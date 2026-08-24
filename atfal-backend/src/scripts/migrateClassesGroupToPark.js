// One-off migration: Class ownership moved from Group to Park.
// Safe to re-run — it only touches documents that still have a `group` field
// and no `park` field yet, and never creates new Class documents.
require('../../app-global');
require(`${__config}/config`);
const { connectDB, mongoose } = require(`${__config}/dbConn`);

const run = async () => {
    await connectDB();

    const classes = mongoose.connection.collection('classes');
    const groups = mongoose.connection.collection('groups');

    const legacy = await classes.find({ group: { $exists: true }, park: { $exists: false } }).toArray();

    if (legacy.length === 0) {
        console.log('[Migrate] No Group-owned classes found. Nothing to do.');
        await mongoose.connection.close();
        process.exit(0);
    }

    console.log(`[Migrate] Found ${legacy.length} class(es) still owned by a Group. Migrating to Park ownership...`);

    let migrated = 0;
    let skipped = 0;
    for (const classDoc of legacy) {
        const group = await groups.findOne({ _id: classDoc.group });
        if (!group || !group.park) {
            console.warn(
                `[Migrate] Skipping class "${classDoc.name}" (${classDoc._id}) — its group ${classDoc.group} no longer exists or has no park.`
            );
            skipped += 1;
            continue;
        }
        await classes.updateOne(
            { _id: classDoc._id },
            { $set: { park: group.park }, $unset: { group: '' } }
        );
        console.log(`[Migrate] Class "${classDoc.name}" (${classDoc._id}) -> park ${group.park}`);
        migrated += 1;
    }

    console.log(`[Migrate] Done. Migrated: ${migrated}, skipped: ${skipped}.`);
    await mongoose.connection.close();
    process.exit(0);
};

run().catch((error) => {
    console.error('[Migrate][Error]', error);
    process.exit(1);
});
