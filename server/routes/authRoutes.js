import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { getMe, login, register, updateProfile } from '../controllers/authController.js'
import { protect } from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { loginRules, profileRules, registerRules } from '../validators/authValidator.js'

const router = Router()

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
})

router.post('/register', authLimiter, registerRules, validate, register)
router.post('/login', authLimiter, loginRules, validate, login)
router.get('/me', protect, getMe)
router.put('/profile', protect, profileRules, validate, updateProfile)

export default router