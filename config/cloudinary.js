const cloudinary = require("cloudinary").v2;
const multer = require("multer");
const path = require("path");

// Cloudinary credentials — add these to your .env
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Use memory storage for multer (store in memory temporarily)
const storage = multer.memoryStorage();

// Multer upload — max 5 images, each max 5MB
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
        console.log('📸 File upload check:', {
            originalname: file.originalname,
            mimetype: file.mimetype,
            size: file.size
        });
        
        // Check mimetype
        const allowedMimetypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (allowedMimetypes.includes(file.mimetype)) {
            return cb(null, true);
        }
        
        // Check extension as fallback
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            return cb(null, true);
        }
        
        console.log('❌ File rejected:', file.mimetype, ext);
        cb(new Error("Only image files (jpg, jpeg, png, webp) are allowed!"));
    }
});

// Helper function to upload buffer to Cloudinary
const uploadToCloudinary = async (file) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "nextstep/products",
                resource_type: "image",
                transformation: [{ width: 800, height: 800, crop: "fill" }]
            },
            (error, result) => {
                if (error) return reject(error);
                resolve(result.secure_url);
            }
        );
        uploadStream.end(file.buffer);
    });
};

module.exports = { cloudinary, upload, uploadToCloudinary };
