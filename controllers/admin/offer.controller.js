
const offerService = require("../../services/admin/offerService");

// 1. SHOW OFFER LIST PAGE


const getOffersPage = async (req, res) => {
    try {
        // Get all offers from service
        const result = await offerService.getAllOffers();
        
        // Render the list page with offers data
        res.render("admin/offerList", {
            offers: result.offers || [],
            name: req.session.admin || 'Admin',
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get offers page error:", error);
        res.status(500).render("admin/500");
    }
};


// 2. SHOW CREATE OFFER FORM


const getAddOfferPage = async (req, res) => {
    try {
        // Get categories and products for form
        const categoriesResult = await offerService.getAllCategories();
        const productsResult = await offerService.getAllProducts();
        
        // Render empty form (no offer data)
        res.render("admin/offerForm", {
            offer: null, // null = create new
            categories: categoriesResult.categories || [],
            products: productsResult.products || [],
            name: req.session.admin || 'Admin',
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get add offer page error:", error);
        res.status(500).render("admin/500");
    }
};

// 3. SHOW EDIT OFFER FORM

const getEditOfferPage = async (req, res) => {
    try {
        const offerId = req.params.id;
        
        // Get offer data
        const offerResult = await offerService.getOfferById(offerId);
        
        if (!offerResult.success) {
            return res.redirect("/admin/offers");
        }
        
        // Get categories and products for dropdowns
        const categoriesResult = await offerService.getAllCategories();
        const productsResult = await offerService.getAllProducts();
        
        // Render form with offer data
        res.render("admin/offerForm", {
            offer: offerResult.offer, // existing offer = edit mode
            categories: categoriesResult.categories || [],
            products: productsResult.products || [],
            name: req.session.admin || 'Admin',
            success: req.query.success || null,
            error: req.query.error || null
        });
    } catch (error) {
        console.error("Get edit offer page error:", error);
        res.status(500).render("admin/500");
    }
};


// 4. CREATE NEW OFFER (Form submission)

const createOffer = async (req, res) => {
    try {
        // Get form data from request body
        const data = req.body;
        
        // Call service to create offer
        const result = await offerService.createOffer(data);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Create offer error:", error);
        res.json({
            success: false,
            message: "Failed to create offer"
        });
    }
};


// 5. UPDATE EXISTING OFFER (Form submission)

const updateOffer = async (req, res) => {
    try {
        const offerId = req.params.id;
        const data = req.body;
        
        // Call service to update offer
        const result = await offerService.updateOffer(offerId, data);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Update offer error:", error);
        res.json({
            success: false,
            message: "Failed to update offer"
        });
    }
};


// 6. DELETE OFFER

const deleteOffer = async (req, res) => {
    try {
        const offerId = req.params.id;
        
        // Call service to delete offer
        const result = await offerService.deleteOffer(offerId);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message
        });
    } catch (error) {
        console.error("Delete offer error:", error);
        res.json({
            success: false,
            message: "Failed to delete offer"
        });
    }
};


// 7. TOGGLE OFFER STATUS (Active/Inactive)


const toggleOfferStatus = async (req, res) => {
    try {
        const offerId = req.params.id;
        
        // Call service to toggle status
        const result = await offerService.toggleOfferStatus(offerId);
        
        // Send JSON response
        res.json({
            success: result.success,
            message: result.message,
            isActive: result.offer ? result.offer.isActive : null
        });
    } catch (error) {
        console.error("Toggle offer status error:", error);
        res.json({
            success: false,
            message: "Failed to toggle offer status"
        });
    }
};

// Export all functions
module.exports = {
    getOffersPage,
    getAddOfferPage,
    getEditOfferPage,
    createOffer,
    updateOffer,
    deleteOffer,
    toggleOfferStatus
};
