# 🛒 NextStep E-commerce Platform

A full-featured e-commerce web application built with Node.js, Express, MongoDB, and EJS.

![Node.js](https://img.shields.io/badge/Node.js-18.x-green)
![Express](https://img.shields.io/badge/Express-5.x-blue)
![MongoDB](https://img.shields.io/badge/MongoDB-9.x-brightgreen)
![License](https://img.shields.io/badge/License-ISC-yellow)

## 📋 Features

### Customer Features
- 🔐 User authentication (Email/Password + Google OAuth)
- 📧 Email OTP verification
- 🛍️ Product browsing with search and filters
- 🛒 Shopping cart management
- 💳 Secure checkout with Razorpay integration
- 📦 Order tracking and management
- 🎟️ Coupon and offer system
- 🎁 Referral system with rewards
- 💰 Wallet system
- ❤️ Wishlist functionality
- 📍 Multiple address management
- 👤 Profile management

### Admin Features
- 📊 Comprehensive dashboard with analytics
- 📦 Product management (CRUD operations)
- 🏷️ Category management
- 👥 User management (block/unblock)
- 📋 Order management with status updates
- 🎟️ Coupon creation and management
- 🎁 Offer management (category-level & product-level)
- 📈 Sales reports with Excel/PDF export
- 📊 Revenue analytics and insights

### Additional Features
- 🔄 Multi-category offers
- 💸 Referral rewards (₹50 signup bonus, ₹100 referrer reward)
- 📱 Responsive design
- 🖼️ Cloudinary image storage
- 📧 Nodemailer email service
- 🔒 Session-based authentication
- ⚡ RESTful API architecture

---

## 🛠️ Tech Stack

**Backend:**
- Node.js
- Express.js
- MongoDB with Mongoose

**Frontend:**
- EJS (Embedded JavaScript templates)
- Bootstrap 5
- JavaScript (ES6+)

**Authentication:**
- Passport.js (Google OAuth)
- bcrypt (Password hashing)
- Express Session

**Payment Gateway:**
- Razorpay

**Cloud Services:**
- Cloudinary (Image storage)

**Email Service:**
- Nodemailer

---

## 📦 Installation

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (local or Atlas)
- npm or yarn

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/mythilisubramaniam/Ecommerce-project.git
   cd Ecommerce-project/NextStep
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   
   Create a `.env` file in the root directory:
   ```env
   # Server
   PORT=3000
   NODE_ENV=development

   # Database
   MONGO_URI=mongodb://127.0.0.1:27017/nextstep

   # Session
   SESSION_SECRET=your-secret-key-here

   # Email (Gmail)
   EMAIL_USER=your-email@gmail.com
   EMAIL_PASS=your-app-specific-password

   # Cloudinary
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret

   # Razorpay
   RAZORPAY_KEY_ID=your-razorpay-key-id
   RAZORPAY_KEY_SECRET=your-razorpay-secret

   # Google OAuth (Optional)
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
   ```

4. **Start MongoDB**
   ```bash
   # If using local MongoDB
   mongod
   ```

5. **Run the application**
   ```bash
   npm start
   ```

6. **Access the application**
   - Customer site: http://localhost:3000
   - Admin panel: http://localhost:3000/admin

---

## 🗂️ Project Structure

```
NextStep/
├── config/              # Configuration files (DB, Cloudinary, Passport, Razorpay)
├── controllers/         # Request handlers
│   ├── admin/          # Admin controllers
│   ├── customer/       # Customer controllers
│   └── user/           # User authentication controllers
├── middlewares/         # Custom middleware (auth, validation, error handling)
├── models/             # MongoDB schemas
├── routes/             # Express routes
├── services/           # Business logic layer
│   ├── admin/          # Admin services
│   └── customer/       # Customer services
├── views/              # EJS templates
│   ├── admin/          # Admin views
│   ├── user/           # Customer views
│   └── partials/       # Reusable components
├── public/             # Static files (CSS, images, uploads)
├── constants/          # Application constants
├── .env                # Environment variables
├── server.js           # Application entry point
└── package.json        # Dependencies
```

---

## 👥 User Roles

### Customer Account
- Register at `/user/signup`
- Verify email with OTP
- Browse products and place orders

### Admin Account
- Access at `/admin/login`
- Default credentials (create manually in MongoDB):
  - Email: admin@example.com
  - Password: (bcrypt hashed)
  - Role: admin

---

## 🔧 Key Configuration

### Email Setup (Gmail)
1. Enable 2-Step Verification in Google Account
2. Generate App Password: https://myaccount.google.com/apppasswords
3. Use app password in `EMAIL_PASS` environment variable

### Cloudinary Setup
1. Create account at https://cloudinary.com
2. Get credentials from Dashboard
3. Add to `.env` file

### Razorpay Setup
1. Create account at https://razorpay.com
2. Get API keys from Dashboard
3. Use test mode for development

---

## 🎨 Features in Detail

### Referral System
- Each user gets a unique referral code
- Share via URL or code
- Referee gets ₹50 signup bonus
- Referrer gets ₹100 when referee makes first order (min ₹500)

### Offer System
- **Category-level offers**: Apply to all products in selected categories
- **Product-level offers**: Apply to specific products
- Percentage or fixed amount discounts
- Automatic best offer calculation

### Wallet System
- Track balance and transactions
- Automatic refunds for cancelled/returned orders
- Use wallet balance during checkout

---

## 📊 Database Models

- **User**: Customer/admin accounts
- **Product**: Product catalog with variants
- **Category**: Product categories
- **Order**: Customer orders with items
- **Cart**: Shopping cart items
- **Address**: Delivery addresses
- **Coupon**: Discount coupons
- **Offer**: Promotional offers
- **Referral**: Referral tracking
- **Wallet**: User wallet transactions
- **Wishlist**: Saved products

---

## 🚀 Deployment

### Deploy on Render (Free)
1. Push code to GitHub
2. Connect repository on Render
3. Add environment variables
4. Deploy

[View detailed deployment guide](./DEPLOYMENT.md)

---

## 🔒 Security Features

- Password hashing with bcrypt
- Session-based authentication
- MongoDB injection prevention
- XSS protection
- CSRF protection
- Input validation and sanitization
- Secure HTTP headers

---

## 📝 API Endpoints

### Authentication
- `POST /user/signup` - User registration
- `POST /user/login` - User login
- `GET /auth/google` - Google OAuth

### Products
- `GET /user/products` - Browse products
- `GET /user/products/:id` - Product details

### Cart
- `POST /cart/add` - Add to cart
- `PUT /cart/update` - Update quantity
- `DELETE /cart/remove` - Remove item

### Orders
- `POST /checkout` - Place order
- `GET /user/orders` - Order history
- `POST /order/cancel` - Cancel order

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

---

## 📄 License

This project is licensed under the ISC License.

---

## 👨‍💻 Author

**Mythili Subramaniam**

GitHub: [@mythilisubramaniam](https://github.com/mythilisubramaniam)

---

## 🙏 Acknowledgments

- Express.js community
- MongoDB documentation
- Bootstrap team
- Cloudinary for image hosting
- Razorpay for payment integration

---

## 📧 Contact

For any queries or support, please reach out through GitHub issues.

---

**⭐ If you like this project, please give it a star!**
