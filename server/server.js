import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import connectDB from './config/db.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import authRoutes from './routes/authRoutes.js'
import blogRoutes from './routes/blogRoutes.js'

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET in server/.env')
  process.exit(1)
}

const app = express()
const PORT = process.env.PORT || 5000

// Render sits behind a proxy; needed for correct client IPs in the rate limiter
app.set('trust proxy', 1)

// CLIENT_URL can hold several origins separated by commas
const allowedOrigins = (process.env.CLIENT_URL || '').split(',').map((o) => o.trim()).filter(Boolean)

app.use(helmet())
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
      callback(new Error('Not allowed by CORS'))
    },
    credentials: true,
  })
)
app.use(express.json({ limit: '1mb' }))
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
  })
)
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'))

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'BlogSphere API is running', timestamp: new Date().toISOString() })
})
app.use('/api/auth', authRoutes)
app.use('/api/blogs', blogRoutes)

app.use(notFound)
app.use(errorHandler)

// Start listening only after the database is connected
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running in ${process.env.NODE_ENV} mode on http://localhost:${PORT}`)
    })
  })
  .catch((error) => {
    console.error('MongoDB connection failed:', error.message)
    process.exit(1)
  })