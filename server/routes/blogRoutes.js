import { Router } from 'express'
import {
  createBlog,
  deleteBlog,
  getBlogBySlug,
  getBlogs,
  getMyBlogById,
  getMyBlogs,
  updateBlog,
  updateStatus,
} from '../controllers/blogController.js'
import { protect } from '../middleware/auth.js'
import validate from '../middleware/validate.js'
import { blogRules } from '../validators/blogValidator.js'

const router = Router()

router.get('/', getBlogs)
router.get('/my', protect, getMyBlogs) // /my routes must stay above /:slug
router.get('/my/:id', protect, getMyBlogById)
router.get('/:slug', getBlogBySlug)
router.post('/', protect, blogRules, validate, createBlog)
router.put('/:id', protect, blogRules, validate, updateBlog)
router.patch('/:id/status', protect, updateStatus)
router.delete('/:id', protect, deleteBlog)

export default router