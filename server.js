require("dotenv").config({ path: require("path").resolve(__dirname, ".env") });

const express = require("express");
const path = require("path");
const connectDB = require("./config/db");
const session = require("express-session");
const passport = require("./config/passport");
const { checkBlocked } = require("./middlewares/auth");
const { notFound, errorHandler } = require("./middlewares/errorHandler");
const app = express();

const userRoutes = require("./routes/user");
const adminRoutes = require("./routes/admin");
const profileRoutes = require("./routes/customer/profile");
const addressRoutes = require("./routes/customer/addresses");
const productsRoutes = require("./routes/customer/products");
const wishlistRoutes = require("./routes/customer/wishlist");
const cartRoutes = require("./routes/customer/cart");
const checkoutRoutes = require('./routes/customer/checkout');
const orderRoutes = require('./routes/customer/order');
const walletRoutes = require('./routes/customer/wallet');
const couponRoutes = require('./routes/customer/coupon');
const referralRoutes = require('./routes/customer/referral');


// Database connection will be handled by startServer() at the end
// connectDB() removed from here

app.use(session({
    secret: process.env.SESSION_SECRET || 'nextstep_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production', // Enable in production
        maxAge: 1000 * 60 * 60 * 24, // 24 hours
        sameSite: 'strict' // CSRF protection
    }
}));

app.use(passport.initialize());
app.use(passport.session());

// Prevent browser caching for authenticated pages
app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');
    next();
});

// Set locals before routes
app.use((req, res, next) => {
    res.locals.user = req.session.user || null;
    res.locals.name = req.session.user?.firstName || null;
    next();
});

app.use(checkBlocked);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.use((req, res, next) => {
    console.log(`REQUEST: ${req.method} ${req.originalUrl}`);
    next();
});

app.use("/user", userRoutes);
app.use("/admin", adminRoutes);
app.use("/profile", checkBlocked, profileRoutes);
app.use("/addresses", checkBlocked, addressRoutes);
app.use("/products", productsRoutes);
app.use("/wishlist", wishlistRoutes);
app.use("/cart", cartRoutes);
app.use('/checkout', checkoutRoutes);
app.use('/order', orderRoutes);
app.use('/wallet', walletRoutes);
app.use("/customer/coupon", couponRoutes);
app.use("/referral", checkBlocked, referralRoutes);

app.get("/login", (req, res) => res.redirect("/user/login"));
app.get("/signup", (req, res) => res.redirect("/user/signup"));
app.get("/", (req, res) => res.redirect("/user"));

app.use(notFound);
app.use(errorHandler);


// Connect to MongoDB and start server
const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        // First connect to MongoDB
        await connectDB();

        // Then start Express server
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1); // Exit if can't connect to database
    }
};

startServer();
