import mongoose from 'mongoose'
import sanitizeHtml from 'sanitize-html'
import AppError from '../utils/AppError.js'
import slugify from '../utils/slugify.js'
import { calculateReadingTime, getWordCount } from '../utils/readingTime.js'
import Blog from '../models/Blog.js'

const SANITIZE_OPTIONS = {
  allowedTags: ['p', 'br', 'h2', 'h3', 'strong', 'em', 's', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code'],
  allowedAttributes: {},
}

const AUTHOR_FIELDS = 'name avatar'
const text = (v) => (typeof v === 'string' ? v.trim() : '')
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function uniqueSlug(title) {
  const base = slugify(title)
  let slug = base
  let n = 2
  while (await Blog.exists({ slug })) slug = `${base}-${n++}`
  return slug
}

// Loads a blog and makes sure the logged-in user owns it
async function findOwnedBlog(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError('Blog not found', 404)
  const blog = await Blog.findById(req.params.id)
  if (!blog) throw new AppError('Blog not found', 404)
  if (!blog.author.equals(req.user._id)) {
    throw new AppError('You can only modify your own blogs', 403)
  }
  return blog
}

function assertPublishable(blog) {
  if (!blog.description || blog.description.length < 20) {
    throw new AppError('Add a description (at least 20 characters) before publishing', 400)
  }
  if (!blog.category) throw new AppError('Choose a category before publishing', 400)
  if (getWordCount(blog.content) < 30) {
    throw new AppError('Content must be at least 30 words before publishing', 400)
  }
}

// POST /api/blogs
export async function createBlog(req, res) {
  const { title, description = '', category = '', tags = [], coverImage = '', status = 'draft' } = req.body
  const content = sanitizeHtml(req.body.content || '', SANITIZE_OPTIONS)

  const blog = await Blog.create({
    title,
    slug: await uniqueSlug(title),
    description,
    content,
    coverImage,
    category,
    tags: [...new Set(tags)],
    status,
    readingTime: calculateReadingTime(content),
    author: req.user._id, // from the verified token, never from the body
  })
  await blog.populate('author', AUTHOR_FIELDS)

  res.status(201).json({
    success: true,
    message: status === 'published' ? 'Blog published successfully' : 'Draft saved successfully',
    blog,
  })
}

// GET /api/blogs  (public, published only)
export async function getBlogs(req, res) {
  const search = text(req.query.search)
  const category = text(req.query.category)
  const tag = text(req.query.tag).toLowerCase()
  const page = Math.max(1, parseInt(req.query.page) || 1)
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 6))

  const filter = { status: 'published' }
  if (search) filter.title = { $regex: escapeRegex(search), $options: 'i' }
  if (category) filter.category = category
  if (tag) filter.tags = tag

  const [total, blogs] = await Promise.all([
    Blog.countDocuments(filter),
    Blog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('author', AUTHOR_FIELDS),
  ])

  res.json({
    success: true,
    blogs,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  })
}

// GET /api/blogs/my  (only the logged-in user's blogs)
export async function getMyBlogs(req, res) {
  const blogs = await Blog.find({ author: req.user._id })
    .sort({ createdAt: -1 })
    .select('-content')
    .populate('author', AUTHOR_FIELDS)

  res.json({
    success: true,
    stats: {
      total: blogs.length,
      published: blogs.filter((b) => b.status === 'published').length,
      drafts: blogs.filter((b) => b.status === 'draft').length,
    },
    blogs,
  })
}

// GET /api/blogs/my/:id  (owner only, used by the edit page)
export async function getMyBlogById(req, res) {
  const blog = await findOwnedBlog(req)
  await blog.populate('author', AUTHOR_FIELDS)
  res.json({ success: true, blog })
}

// GET /api/blogs/:slug  (public, published only)
export async function getBlogBySlug(req, res) {
  const blog = await Blog.findOne({ slug: req.params.slug, status: 'published' }).populate(
    'author',
    AUTHOR_FIELDS
  )
  if (!blog) throw new AppError('Blog not found', 404)
  res.json({ success: true, blog })
}

// PUT /api/blogs/:id  (owner only)
export async function updateBlog(req, res) {
  const blog = await findOwnedBlog(req)
  const { title, description = '', category = '', tags = [], coverImage = '', status } = req.body
  const content = sanitizeHtml(req.body.content || '', SANITIZE_OPTIONS)

  Object.assign(blog, {
    title,
    description,
    category,
    coverImage,
    content,
    tags: [...new Set(tags)],
    readingTime: calculateReadingTime(content),
  })
  if (status) blog.status = status
  if (blog.status === 'published') assertPublishable(blog)

  await blog.save()
  await blog.populate('author', AUTHOR_FIELDS)
  res.json({ success: true, message: 'Blog updated successfully', blog })
}

// PATCH /api/blogs/:id/status  (owner only)
export async function updateStatus(req, res) {
  const { status } = req.body
  if (!['draft', 'published'].includes(status)) {
    throw new AppError('Status must be draft or published', 400)
  }
  const blog = await findOwnedBlog(req)
  blog.status = status
  if (status === 'published') assertPublishable(blog)

  await blog.save()
  await blog.populate('author', AUTHOR_FIELDS)
  res.json({
    success: true,
    message: status === 'published' ? 'Blog published' : 'Blog moved to drafts',
    blog,
  })
}

// DELETE /api/blogs/:id  (owner only)
export async function deleteBlog(req, res) {
  const blog = await findOwnedBlog(req)
  await blog.deleteOne()
  res.json({ success: true, message: 'Blog deleted successfully' })
}