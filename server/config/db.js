import mongoose from 'mongoose'

export default async function connectDB() {
  if (!process.env.MONGO_URI) {
    console.error('Missing MONGO_URI in server/.env')
    process.exit(1)
  }
  const conn = await mongoose.connect(process.env.MONGO_URI)
  console.log(`MongoDB connected: ${conn.connection.host}`)
}