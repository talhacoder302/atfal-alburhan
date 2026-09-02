const Group = require(`${__models}/group`);
const Park = require(`${__models}/park`);
const Student = require(`${__models}/student`);
const GroupMurabbi = require(`${__models}/groupMurabbi`);
const MurabbiMuawin = require(`${__models}/murabbiMuawin`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { escapeRegex } = require(`${__utils}/text`);
const { getGroupTeam } = require(`${__controller}/groupTeam`);
const { getAccessibleParkIds, scopeParkFilter } = require(`${__utils}/scope`);

const MIN_NAME_LENGTH = 2;
const MAX_DESCRIPTION_LENGTH = 500;
const ALLOWED_SORT_FIELDS = ["name", "createdAt", "updatedAt"];
const USER_TEAM_FIELDS = "name email role isActive";

const GROUP_PARK_POPULATE = {
    path: "park",
    select: "name isActive city",
    populate: { path: "city", select: "name" },
};

function findByNameCaseInsensitive(name) {
    return new RegExp(`^${escapeRegex(name)}$`, "i");
}

/** Batch-attaches `murabbi`/`muawins` to a page of lean Group objects via two
 * grouped queries (never N+1), mirroring activities.js's attachParticipantCounts. */
async function attachTeams(groups) {
    if (groups.length === 0) return groups;
    const ids = groups.map((g) => g._id);

    const [murabbiAssignments, muawinAssignments] = await Promise.all([
        GroupMurabbi.find({ group: { $in: ids }, isActive: true }).populate("murabbi", USER_TEAM_FIELDS).lean(),
        MurabbiMuawin.find({ group: { $in: ids }, isActive: true }).populate("muawin", USER_TEAM_FIELDS).lean(),
    ]);

    const murabbiByGroup = new Map(murabbiAssignments.map((a) => [a.group.toString(), a.murabbi]));
    const muawinsByGroup = new Map();
    for (const a of muawinAssignments) {
        const key = a.group.toString();
        if (!muawinsByGroup.has(key)) muawinsByGroup.set(key, []);
        muawinsByGroup.get(key).push(a.muawin);
    }

    return groups.map((g) => ({
        ...g,
        murabbi: murabbiByGroup.get(g._id.toString()) ?? null,
        muawins: muawinsByGroup.get(g._id.toString()) ?? [],
    }));
}

exports.createGroup = async (req, res) => {
    try {
        const { name, description, park, isActive } = req.body || {};
        const trimmedName = typeof name === "string" ? name.trim() : "";
        const trimmedDescription = typeof description === "string" ? description.trim() : "";

        const errors = [];
        if (trimmedName.length < MIN_NAME_LENGTH) {
            errors.push(`Group name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (!park || typeof park !== "string") {
            errors.push("Park is required.");
        }
        if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
            errors.push(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const parkDoc = await Park.findById(park);
        if (!parkDoc) {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }
        if (!parkDoc.isActive) {
            return responseHandler.validationError(
                res,
                ["Cannot add a group to an inactive park."],
                "Validation failed."
            );
        }

        const existing = await Group.findOne({
            park: parkDoc._id,
            name: findByNameCaseInsensitive(trimmedName),
        });
        if (existing) {
            return responseHandler.validationError(
                res,
                ["A group with this name already exists in this park."],
                "Validation failed."
            );
        }

        const group = await Group.create({
            name: trimmedName,
            description: trimmedDescription,
            park: parkDoc._id,
            isActive: typeof isActive === "boolean" ? isActive : true,
        });

        return responseHandler.success(res, { group: group.toObject() }, "Group created successfully.", 201);
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.validationError(res, ["Selected park was not found."], "Validation failed.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A group with this name already exists in this park."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.listGroups = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
        const { search, status, park, city, sortBy, sortOrder, includeTeam } = req.query;

        const filter = {};
        if (search && typeof search === "string" && search.trim()) {
            filter.name = new RegExp(escapeRegex(search.trim()), "i");
        }
        if (status === "active") filter.isActive = true;
        else if (status === "inactive") filter.isActive = false;

        let candidateParkIds = null;
        if (park && typeof park === "string") {
            candidateParkIds = [park];
        } else if (city && typeof city === "string") {
            candidateParkIds = await Park.find({ city }).distinct("_id");
        }
        // Never let a caller-supplied park/city filter override the caller's
        // actual scope — intersect the two rather than trusting the query param.
        const accessibleParkIds = await getAccessibleParkIds(req.scope);
        const parkFilter = scopeParkFilter(candidateParkIds, accessibleParkIds);
        if (parkFilter !== null) filter.park = parkFilter;

        const sortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : "name";
        const sortDirection = sortOrder === "desc" ? -1 : 1;

        const [groups, total] = await Promise.all([
            Group.find(filter)
                .populate(GROUP_PARK_POPULATE)
                .sort({ [sortField]: sortDirection })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Group.countDocuments(filter),
        ]);

        const groupsWithTeam = includeTeam === "true" ? await attachTeams(groups) : groups;

        return responseHandler.success(
            res,
            {
                groups: groupsWithTeam,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.max(Math.ceil(total / limit), 1),
                },
            },
            "Groups fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            // Malformed park filter id — no groups can match it.
            return responseHandler.success(
                res,
                { groups: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } },
                "Groups fetched successfully."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.getGroup = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id).populate(GROUP_PARK_POPULATE);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }
        const team = await getGroupTeam(group._id);
        return responseHandler.success(
            res,
            { group: { ...group.toObject(), ...team } },
            "Group fetched successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.updateGroup = async (req, res) => {
    try {
        const { name, description } = req.body || {};

        const errors = [];
        if (name !== undefined && (typeof name !== "string" || name.trim().length < MIN_NAME_LENGTH)) {
            errors.push(`Group name must be at least ${MIN_NAME_LENGTH} characters.`);
        }
        if (
            description !== undefined &&
            typeof description === "string" &&
            description.trim().length > MAX_DESCRIPTION_LENGTH
        ) {
            errors.push(`Description must be at most ${MAX_DESCRIPTION_LENGTH} characters.`);
        }
        if (errors.length) {
            return responseHandler.validationError(res, errors, "Validation failed.");
        }

        const group = await Group.findById(req.params.id);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        if (name !== undefined) {
            const trimmedName = name.trim();
            if (trimmedName.toLowerCase() !== group.name.toLowerCase()) {
                const existing = await Group.findOne({
                    _id: { $ne: group._id },
                    park: group.park,
                    name: findByNameCaseInsensitive(trimmedName),
                });
                if (existing) {
                    return responseHandler.validationError(
                        res,
                        ["A group with this name already exists in this park."],
                        "Validation failed."
                    );
                }
            }
            group.name = trimmedName;
        }

        if (description !== undefined) {
            group.description = typeof description === "string" ? description.trim() : "";
        }

        await group.save();
        await group.populate("park", "name isActive");
        return responseHandler.success(res, { group: group.toObject() }, "Group updated successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        if (error.code === 11000) {
            return responseHandler.validationError(
                res,
                ["A group with this name already exists in this park."],
                "Validation failed."
            );
        }
        return responseHandler.error(res, error);
    }
};

exports.setGroupStatus = async (req, res) => {
    try {
        const { isActive } = req.body || {};
        if (typeof isActive !== "boolean") {
            return responseHandler.validationError(res, ["isActive must be a boolean."], "Validation failed.");
        }

        const group = await Group.findById(req.params.id);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        group.isActive = isActive;
        await group.save();
        await group.populate("park", "name isActive");

        return responseHandler.success(
            res,
            { group: group.toObject() },
            `Group ${isActive ? "activated" : "deactivated"} successfully.`
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.deleteGroup = async (req, res) => {
    try {
        const group = await Group.findById(req.params.id);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const studentsCount = await Student.countDocuments({ group: group._id, isDeleted: { $ne: true } });
        if (studentsCount > 0) {
            return responseHandler.validationError(
                res,
                ["This group still has atfal assigned to it. Move or remove them before deleting."],
                "Action not allowed."
            );
        }

        await group.deleteOne();
        return responseHandler.success(res, {}, "Group deleted successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};
