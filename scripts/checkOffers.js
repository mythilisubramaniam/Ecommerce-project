// Check Offers in Database
require('dotenv').config();
const mongoose = require('mongoose');
const Offer = require('../models/offerModel');
const Category = require('../models/categoryModel');

async function checkOffers() {
    try {
        // Connect to database
        await mongoose.connect(process.env.MONGO_URI);
        console.log('✅ Connected to database');

        // Get all categories
        const categories = await Category.find({ isDeleted: false });
        console.log(`\n📦 Found ${categories.length} categories:`);
        categories.forEach(cat => {
            console.log(`  - ${cat.name} (ID: ${cat._id})`);
        });

        // Get all offers
        const allOffers = await Offer.find({}).populate('category', 'name');
        console.log(`\n🎁 Found ${allOffers.length} total offers in database:`);
        
        if (allOffers.length === 0) {
            console.log('  ❌ No offers found! Create offers from admin panel.');
        } else {
            allOffers.forEach(offer => {
                const now = new Date();
                const isActive = offer.isActive ? '✅ Active' : '❌ Inactive';
                const isValidDate = (offer.validFrom <= now && offer.validTo >= now) ? '✅ Valid' : '❌ Expired/Future';
                const categoryName = offer.category ? offer.category.name : 'All Categories';
                
                console.log(`\n  ${offer.name}`);
                console.log(`    Category: ${categoryName}`);
                console.log(`    Discount: ${offer.discountValue}${offer.discountType === 'percentage' ? '%' : '₹'}`);
                console.log(`    Status: ${isActive}`);
                console.log(`    Date Valid: ${isValidDate}`);
                console.log(`    Valid From: ${offer.validFrom.toLocaleDateString()}`);
                console.log(`    Valid To: ${offer.validTo.toLocaleDateString()}`);
            });
        }

        // Check active offers
        const now = new Date();
        const activeOffers = await Offer.find({
            isActive: true,
            validFrom: { $lte: now },
            validTo: { $gte: now }
        }).populate('category', 'name');

        console.log(`\n\n🔥 Currently ACTIVE and VALID offers: ${activeOffers.length}`);
        if (activeOffers.length > 0) {
            activeOffers.forEach(offer => {
                const categoryName = offer.category ? offer.category.name : 'All Categories';
                console.log(`  ✅ ${offer.name} - ${categoryName} - ${offer.discountValue}${offer.discountType === 'percentage' ? '%' : '₹'}`);
            });
        } else {
            console.log('  ❌ No active offers! Please create an offer from admin panel.');
        }

        mongoose.connection.close();
        console.log('\n✅ Done!');
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
}

checkOffers();
