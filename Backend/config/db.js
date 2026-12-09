import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URL);
    console.log("MongoDB is Connected to Server !");
    return conn;
  } catch (error) {
    console.log(error);
  }
};
