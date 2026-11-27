const multer = require('multer')
const cloudinary = require('cloudinary').v2

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, fields: 64, parts: 69, fieldSize: 16 * 1024 },
  fileFilter(req, file, cb) {
    if (/^image\/(jpeg|png|webp)$/.test(file.mimetype)) return cb(null, true)
    cb(Object.assign(new Error('Only JPG, PNG or WebP images are allowed'), { status: 400 }))
  },
})

const uploadToCloudinary = (buffer, folder, transformation) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, transformation },
      (error, result) => (error ? reject(error) : resolve(result))
    )
    stream.end(buffer)
  })

module.exports = { upload, uploadToCloudinary }