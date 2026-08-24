require('../../app-global');
require(`${__config}/config`); // loads environment variables via dotenv
const { connectDB, mongoose } = require(`${__config}/dbConn`);
const User = require(`${__models}/users`);

const run = async () => {
    const { SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD } = process.env;

    if (!SUPER_ADMIN_NAME || !SUPER_ADMIN_EMAIL || !SUPER_ADMIN_PASSWORD) {
        console.error('[Seed][Error] SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in the environment.');
        process.exit(1);
    }

    await connectDB();

    const email = SUPER_ADMIN_EMAIL.toLowerCase().trim();
    const existing = await User.findOne({ email });

    if (existing) {
        console.log(`[Seed] Super Admin already exists for ${email}. Skipping.`);
        await mongoose.connection.close();
        process.exit(0);
    }

    const superAdmin = new User({
        name: SUPER_ADMIN_NAME,
        email,
        password: SUPER_ADMIN_PASSWORD,
        role: 'SUPER_ADMIN',
        isActive: true,
    });

    await superAdmin.save();
    console.log(`[Seed] Super Admin created successfully: ${email}`);

    await mongoose.connection.close();
    process.exit(0);
};

run().catch((error) => {
    console.error('[Seed][Error]', error);
    process.exit(1);
});
