import jwt from 'jsonwebtoken'
import AppError from '../utils/AppError.js'
import User from '../models/User.js'

export async function protect(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw new AppError('Not authorized. Please log in.', 401)

  let payload
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET)
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new AppError('Your session has expired. Please log in again.', 401)
    }
    throw new AppError('Invalid token. Please log in again.', 401)
  }

  const user = await User.findById(payload.id)
  if (!user) throw new AppError('The account for this token no longer exists.', 401)

  req.user = user
  next()
}