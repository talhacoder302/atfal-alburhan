const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        const uri = process.env.MONGO_URI;
        if (!uri) {
            throw new Error('MONGO_URI is not defined in environment variables');
        }
        await mongoose.connect(uri);
        console.log('[Database] MongoDB connected successfully');
    } catch (error) {
        console.error('[Database][Error]', error.message);
        process.exit(1);
    }
};

module.exports = { connectDB, mongoose };
