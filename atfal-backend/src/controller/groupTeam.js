const Group = require(`${__models}/group`);
const User = require(`${__models}/users`);
const GroupMurabbi = require(`${__models}/groupMurabbi`);
const MurabbiMuawin = require(`${__models}/murabbiMuawin`);
const { responseHandler } = require(`${__utils}/responseHandler`);
const { ROLES } = require(`${__utils}/roles`);

const USER_TEAM_FIELDS = "name email role isActive createdAt updatedAt";

/**
 * Current team snapshot for a group: the active Murabbi (or null) and the
 * list of Muawin currently supporting them within this group.
 */
async function getGroupTeam(groupId) {
    const activeMurabbiAssignment = await GroupMurabbi.findOne({
        group: groupId,
        isActive: true,
    }).populate("murabbi", USER_TEAM_FIELDS);

    const murabbi = activeMurabbiAssignment?.murabbi ?? null;

    let muawins = [];
    if (murabbi) {
        const muawinAssignments = await MurabbiMuawin.find({
            group: groupId,
            murabbi: murabbi._id,
            isActive: true,
        })
            .populate("muawin", USER_TEAM_FIELDS)
            .sort({ assignedAt: 1 });
        muawins = muawinAssignments.map((a) => a.muawin);
    }

    return { murabbi, muawins };
}

exports.getGroupTeam = getGroupTeam;

exports.assignMurabbi = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body || {};

        if (!userId || typeof userId !== "string") {
            return responseHandler.validationError(res, ["User is required."], "Validation failed.");
        }

        const group = await Group.findById(groupId);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const user = await User.findById(userId);
        if (!user) {
            return responseHandler.validationError(res, ["Selected user was not found."], "Validation failed.");
        }
        if (user.role !== ROLES.MURABBI) {
            return responseHandler.validationError(
                res,
                ["Selected user does not have the Murabbi role."],
                "Validation failed."
            );
        }
        if (!user.isActive) {
            return responseHandler.validationError(res, ["Selected user is inactive."], "Validation failed.");
        }

        const currentActive = await GroupMurabbi.findOne({ group: group._id, isActive: true });
        if (currentActive && currentActive.murabbi.toString() === user._id.toString()) {
            return responseHandler.validationError(
                res,
                ["This user is already the Murabbi for this group."],
                "Validation failed."
            );
        }

        if (currentActive) {
            currentActive.isActive = false;
            currentActive.removedAt = new Date();
            await currentActive.save();

            await MurabbiMuawin.updateMany(
                { group: group._id, murabbi: currentActive.murabbi, isActive: true },
                { isActive: false, removedAt: new Date() }
            );
        }

        await GroupMurabbi.create({ group: group._id, murabbi: user._id });

        const team = await getGroupTeam(group._id);
        return responseHandler.success(
            res,
            team,
            currentActive ? "Murabbi reassigned successfully." : "Murabbi assigned successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.removeMurabbi = async (req, res) => {
    try {
        const { groupId } = req.params;

        const group = await Group.findById(groupId);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const currentActive = await GroupMurabbi.findOne({ group: group._id, isActive: true });
        if (!currentActive) {
            return responseHandler.notFound(res, "This group has no Murabbi assigned.");
        }

        currentActive.isActive = false;
        currentActive.removedAt = new Date();
        await currentActive.save();

        await MurabbiMuawin.updateMany(
            { group: group._id, murabbi: currentActive.murabbi, isActive: true },
            { isActive: false, removedAt: new Date() }
        );

        const team = await getGroupTeam(group._id);
        return responseHandler.success(res, team, "Murabbi removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.assignMuawin = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { userId } = req.body || {};

        if (!userId || typeof userId !== "string") {
            return responseHandler.validationError(res, ["User is required."], "Validation failed.");
        }

        const group = await Group.findById(groupId);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const activeMurabbiAssignment = await GroupMurabbi.findOne({ group: group._id, isActive: true });
        if (!activeMurabbiAssignment) {
            return responseHandler.validationError(
                res,
                ["Assign a Murabbi to this group before adding Muawin."],
                "Validation failed."
            );
        }
        const murabbiId = activeMurabbiAssignment.murabbi;

        const user = await User.findById(userId);
        if (!user) {
            return responseHandler.validationError(res, ["Selected user was not found."], "Validation failed.");
        }
        if (user.role !== ROLES.MUAWIN) {
            return responseHandler.validationError(
                res,
                ["Selected user does not have the Muawin role."],
                "Validation failed."
            );
        }
        if (!user.isActive) {
            return responseHandler.validationError(res, ["Selected user is inactive."], "Validation failed.");
        }

        const existingForThisMurabbi = await MurabbiMuawin.findOne({
            group: group._id,
            murabbi: murabbiId,
            muawin: user._id,
            isActive: true,
        });
        if (existingForThisMurabbi) {
            return responseHandler.validationError(
                res,
                ["This user is already assigned as Muawin for this Murabbi."],
                "Validation failed."
            );
        }

        // If this Muawin already has a different active assignment, move them —
        // this is what makes "assign" double as "reassign" without a separate endpoint.
        const existingElsewhere = await MurabbiMuawin.findOne({ muawin: user._id, isActive: true });
        if (existingElsewhere) {
            existingElsewhere.isActive = false;
            existingElsewhere.removedAt = new Date();
            await existingElsewhere.save();
        }

        await MurabbiMuawin.create({ group: group._id, murabbi: murabbiId, muawin: user._id });

        const team = await getGroupTeam(group._id);
        return responseHandler.success(
            res,
            team,
            existingElsewhere ? "Muawin reassigned successfully." : "Muawin assigned successfully."
        );
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};

exports.removeMuawin = async (req, res) => {
    try {
        const { groupId, userId } = req.params;

        const group = await Group.findById(groupId);
        if (!group) {
            return responseHandler.notFound(res, "Group not found.");
        }

        const assignment = await MurabbiMuawin.findOne({
            group: group._id,
            muawin: userId,
            isActive: true,
        });
        if (!assignment) {
            return responseHandler.notFound(res, "This Muawin is not assigned to this group.");
        }

        assignment.isActive = false;
        assignment.removedAt = new Date();
        await assignment.save();

        const team = await getGroupTeam(group._id);
        return responseHandler.success(res, team, "Muawin removed successfully.");
    } catch (error) {
        if (error.name === "CastError") {
            return responseHandler.notFound(res, "Group not found.");
        }
        return responseHandler.error(res, error);
    }
};
