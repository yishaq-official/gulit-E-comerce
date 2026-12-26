const mongoose= require('mongoose');
const dotenv= require('dotenv');

dotenv.config();

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.DATABASE_URL, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log('database succesfully connected.', conn.connection.host);
        return conn;
    } catch (err) {
        console.error('Database connection failed:', err.message);
        throw err;
    }
};

module.exports=connectDB;