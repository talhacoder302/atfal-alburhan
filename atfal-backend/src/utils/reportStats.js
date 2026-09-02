const Attendance = require(`${__models}/attendance`);

/**
 * Optional ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD -> a Mongo date range, or
 * null when neither is given (meaning "all-time", no filter).
 */
function resolveDateRange(query) {
    const { startDate, endDate } = query || {};
    const range = {};
    if (typeof startDate === "string" && startDate) {
        const start = new Date(`${startDate}T00:00:00.000`);
        if (!Number.isNaN(start.getTime())) range.$gte = start;
    }
    if (typeof endDate === "string" && endDate) {
        const end = new Date(`${endDate}T23:59:59.999`);
        if (!Number.isNaN(end.getTime())) range.$lte = end;
    }
    return Object.keys(range).length ? range : null;
}

/** Attendance docs only ever exist once a session has actually been taken, so
 * matching against the Attendance collection (never ClassDate directly) is what
 * keeps un-taken / future sessions out of every calculation for free. */
async function getStatusSummary(matchStage) {
    const results = await Attendance.aggregate([{ $match: matchStage }, { $group: { _id: "$status", count: { $sum: 1 } } }]);
    let present = 0;
    let absent = 0;
    let leave = 0;
    for (const r of results) {
        if (r._id === "PRESENT") present = r.count;
        else if (r._id === "ABSENT") absent = r.count;
        else if (r._id === "LEAVE") leave = r.count;
    }
    const totalSessions = present + absent + leave;
    const percentage = totalSessions > 0 ? Math.round((present / totalSessions) * 1000) / 10 : 0;
    return { present, absent, leave, totalSessions, percentage };
}

/** Generic group-by-status count, e.g. ActivityParticipant's REGISTERED/ATTENDED/ABSENT. */
async function countByStatus(Model, matchStage) {
    const results = await Model.aggregate([{ $match: matchStage }, { $group: { _id: "$status", count: { $sum: 1 } } }]);
    const counts = {};
    let total = 0;
    for (const r of results) {
        counts[r._id] = r.count;
        total += r.count;
    }
    return { counts, total };
}

module.exports = { resolveDateRange, getStatusSummary, countByStatus };
