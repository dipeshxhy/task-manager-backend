import mongoose from 'mongoose';

export const connectDB = async()=>{
  try {
    await mongoose.connect(process.env.MONGO_URI)
    console.log('MongoDB connected successful')
    
  } catch (error) {
    console.log('MongoDB connection failed', error)
    process.exit(1)
    
  }
}