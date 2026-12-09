
const Order = require("../../models/orderModel");
const User = require("../../models/userModel");
const WalletTransaction = require("../../models/walletModel");


// Get order list with search, filter, sort and pagination
const getOrderList = async ({
    page = 1,
    limit = 10,
    search = "",
    status = "",
    sortBy = "ordered_at",
    sortOrder = "desc"
}) => {

    const skip = (page - 1) * limit;

    const query = {};
    
//code check
  

//     const user= await  User.findOne({
            
//                 firstName: /^Mythili$/i ,
//                 lastName:  /^s$/i  
        
//         }).select("_id");
//   if(user){
//     query.user_id=user._id;
//   }else{
//     return {
//          orders:[],
//         currentPage: page,
//         totalPages:0,
//         totalOrders:0

//     }
//   }

// const result = await Order.aggregate([
//     {
//         $unwind: "$products"
//     },
//     {
//         $match: {
//             "products.status": "DELIVERED"
//         }
//     },
//     {
//         $lookup: {
//             from: "products",
//             localField: "products.variation",
//             foreignField: "variants._id",
//             as: "product"
//         }
//     },
//     {
//         $unwind: "$product"
//     },
//     {
//         $lookup: {
//             from: "categories",
//             localField: "product.category",
//             foreignField: "_id",
//             as: "category"
//         }
//     },
//     {
//         $unwind: "$category"
//     },
//     {
//         $group: {
//             _id: "$category.name",
//             totalQuantity: {
//                 $sum: "$products.quantity"
//             }
//         }
//     },
//     {
//         $sort: {
//             totalQuantity: -1
//         }
//     },
//     {
//         $limit: 10
//     }
// ]);

// console.table(result);
//   const order1= await Order.aggregate([
//     {
//         $unwind:"$products"
//     },
//     {
//         $group:{
//             _id:"$products.name",
//             topquantity:{
//                 $sum:"$products.quantity"}
//         }
//     },
//     {
//         $sort:{
//             topquantity:-1
//         }
//     },
//     {
//         $limit:10
//     }
//   ])
//   console.log("top selling category");
//   console.table(order1)


// const orders1=await Order.find({})
// let topProducts={};
// for(const order of orders1){
//     for(const item of order.products){
//   if(topProducts[item.name]){
//     topProducts[item.name]+=item.quantity;
//   }else{
//     topProducts[item.name]=item.quantity;
//   }
//     }
// }
// let result= Object.entries(topProducts).map(([name,quantity])=>({name,quantity}))
// result.sort((a,b)=>b.quantity-a.quantity)
//  result=result.slice(0,10);
//  console.table(result);


    // Search by order number or user details
    if (search) {

        const searchRegex = new RegExp(search, "i");

        const users = await User.find({
            $or: [
                { firstName: searchRegex },
                { lastName: searchRegex },
                { email: searchRegex }
            ]
        }).select("_id");

        const userIds = [];

        for (const user of users) {
            userIds.push(user._id);
        }

        query.$or = [
            { order_number: searchRegex },
            { user_id: { $in: userIds } }
        ];
    }
   
    // Filter by status
    // query.status = "CANCELLED";
    if (status) {
        query.status = status;
    }

    // Sort
    const sort = {};

    if (sortOrder === "desc") {
        sort[sortBy] = -1;
    } else {
        sort[sortBy] = 1;
    }

    // Total orders
    const totalOrders = await Order.countDocuments(query);

    // Get orders
    const orders = await Order.find(query)
        .populate(
            "user_id",
            "firstName lastName email phoneNumber"
        )
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean();

    const totalPages = Math.ceil(totalOrders / limit);

    return {
        orders,
        currentPage: page,
        totalPages,
        totalOrders
    };
};


// Get order details
const const getOrderDetail = async (orderId) => {

    const order = await Order.findById(orderId)
        .populate("user_id", "firstName lastName email phoneNumber")
        .populate({
            path: "products.productId",
            select: "name brand images category"
        })
        .lean();

    if (!order) {
        throw new Error("ORDER_NOT_FOUND");
    }

    return order;
};


// Update complete order status
const updateOrderStatus = async (orderId, newStatus) => {

    const validStatuses = [
        "PENDING",
        "ORDERED",
        "SHIPPED",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "CANCELLED",
        "RETURNED",
        "IN_PROGRESS",
        "PARTIALLY_DELIVERED",
        "PARTIALLY_SHIPPED"
    ];

    if (!validStatuses.includes(newStatus)) {
        throw new Error("INVALID_ORDER_STATUS");
    }

    const order = await Order.findById(orderId);

    if (!order) {
        throw new Error("ORDER_NOT_FOUND");
    }

    order.status = newStatus;

    // When order is delivered
    if (newStatus === "DELIVERED") {

        if (!order.delivered_at) {
            order.delivered_at = new Date();
        }

        for (const product of order.products) {

            if (
                product.status !== "CANCELLED" &&
                product.status !== "RETURNED"
            ) {
                product.status = "DELIVERED";
            }
        }
    }

    // When order is cancelled
    if (newStatus === "CANCELLED") {

        for (const product of order.products) {

            if (
                product.status !== "DELIVERED" &&
                product.status !== "RETURNED"
            ) {
                product.status = "CANCELLED";
            }
        }

        order.cancelled_at = new Date();
    }

    await order.save();

    return order;
};


// Update individual product status
const updateProductStatus = async (
    orderId,
    productId,
    newStatus
) => {
    // Define status progression order (lower index = earlier in progression)
    const statusProgression = {
        "ORDERED": 0,
        "SHIPPED": 1,
        "OUT_FOR_DELIVERY": 2,
        "DELIVERED": 3
    };

    // Terminal statuses that cannot be changed
    const terminalStatuses = ["DELIVERED", "CANCELLED", "RETURN_REQUESTED", "RETURNED"];

    const validProductStatuses = [
        "ORDERED",
        "SHIPPED",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "CANCELLED",
        "RETURN_REQUESTED",
        "RETURNED"
    ];

    if (!validProductStatuses.includes(newStatus)) {
        throw new Error("INVALID_PRODUCT_STATUS");
    }

    const order = await Order.findById(orderId);

    if (!order) {
        throw new Error("ORDER_NOT_FOUND");
    }

    const product = order.products.id(productId);

    if (!product) {
        throw new Error("ORDER_PRODUCT_NOT_FOUND");
    }

    const currentStatus = product.status || "ORDERED";

    // Prevent changing terminal statuses
    if (terminalStatuses.includes(currentStatus)) {
        throw new Error("CANNOT_CHANGE_TERMINAL_STATUS");
    }

    // Prevent backward progression (reverting to previous status)
    if (statusProgression[currentStatus] !== undefined && 
        statusProgression[newStatus] !== undefined) {
        
        if (statusProgression[newStatus] < statusProgression[currentStatus]) {
            throw new Error("CANNOT_REVERT_TO_PREVIOUS_STATUS");
        }
    }

    product.status = newStatus;

    // Update overall order status
    updateOverallOrderStatus(order);

    await order.save();

    return order;
};


// Update overall order status
const updateOverallOrderStatus = (order) => {

    const products = order.products;

    if (products.length === 0) {
        return;
    }

    let deliveredCount = 0;
    let shippedCount = 0;
    let outForDeliveryCount = 0;
    let cancelledCount = 0;
    let returnedCount = 0;

    for (const product of products) {

        if (product.status === "DELIVERED") {
            deliveredCount++;
        }

        if (product.status === "SHIPPED") {
            shippedCount++;
        }

        if (product.status === "OUT_FOR_DELIVERY") {
            outForDeliveryCount++;
        }

        if (product.status === "CANCELLED") {
            cancelledCount++;
        }

        if (product.status === "RETURNED") {
            returnedCount++;
        }
    }

    // All products delivered
    if (deliveredCount === products.length) {

        order.status = "DELIVERED";

        if (!order.delivered_at) {
            order.delivered_at = new Date();
        }

        return;
    }

    // All products cancelled
    if (cancelledCount === products.length) {
        order.status = "CANCELLED";
        return;
    }

    // All products returned
    if (returnedCount === products.length) {
        order.status = "RETURNED";
        return;
    }

    // Some products delivered
    if (deliveredCount > 0) {
        order.status = "PARTIALLY_DELIVERED";
        return;
    }

    // Some products shipped
    if (shippedCount > 0) {
        order.status = "PARTIALLY_SHIPPED";
        return;
    }

    // All products shipped
    if (shippedCount === products.length) {
        order.status = "SHIPPED";
        return;
    }

    // All products out for delivery
    if (outForDeliveryCount === products.length) {
        order.status = "OUT_FOR_DELIVERY";
        return;
    }

    order.status = "IN_PROGRESS";
};


// Cancel complete order
const cancelOrder = async (orderId, reason = "") => {

    const order = await Order.findById(orderId);

    if (!order) {
        throw new Error("ORDER_NOT_FOUND");
    }

    // Already delivered
    if (order.status === "DELIVERED") {
        throw new Error("ORDER_ALREADY_DELIVERED");
    }

    // Already cancelled
    if (order.status === "CANCELLED") {
        throw new Error("ORDER_ALREADY_CANCELLED");
    }

    order.status = "CANCELLED";

    // Cancel all active products
    for (const product of order.products) {

        if (
            product.status !== "DELIVERED" &&
            product.status !== "RETURNED"
        ) {
            product.status = "CANCELLED";
        }
    }

    // Save cancellation reason
    if (reason) {
        order.notes = `Cancellation reason: ${reason}`;
    }

    order.cancelled_at = new Date();

    await order.save();

    return order;
};


// Verify return request
const verifyReturn = async (
    orderId,
    productId,
    approved,
    refundAmount = 0
) => {

    const order = await Order.findById(orderId);

    if (!order) {
        throw new Error("ORDER_NOT_FOUND");
    }

    const product = order.products.id(productId);

    if (!product) {
        throw new Error("ORDER_PRODUCT_NOT_FOUND");
    }

    // Check return request
    if (product.status !== "RETURN_REQUESTED") {
        throw new Error("NO_RETURN_REQUEST");
    }

    // Create return details if missing
    if (!product.return_details) {
        product.return_details = {};
    }

    // Approve return
    if (approved) {

        product.status = "RETURNED";

        product.return_details.status = "APPROVED";

        // Calculate refund amount correctly
        // Use the same logic as cancellation: product price minus coupon discount
        let refund = refundAmount;

        if (!refund || refund <= 0) {
            const productTotal = product.price * product.quantity;
            const couponDiscount = product.coupon_discount_allocated || 0;
            refund = productTotal - couponDiscount;
        }

        product.return_details.refundAmount = refund;

        // Find user
        const user = await User.findById(order.user_id);

        if (user) {

            user.wallet = (user.wallet || 0) + refund;

            await user.save();

            // Create wallet transaction
            await WalletTransaction.create({
                user_id: order.user_id,
                amount: refund,
                type: "credit",
                description:
                    `Refund for returned product in Order #${order.order_number}`,
                order_id: order._id
            });
        }

    } else {

        // Reject return
        product.status = "DELIVERED";

        product.return_details.status = "REJECTED";
    }

    // Update overall order status
    updateOverallOrderStatus(order);

    await order.save();

    return order;
};


module.exports = {
    getOrderList,
    getOrderDetail,
    updateOrderStatus,
    updateProductStatus,
    cancelOrder,
    verifyReturn
};

//code check

//     const user= await  User.findOne({
            
//                 firstName: /^Mythili$/i ,
//                 lastName:  /^s$/i  
        
//         }).select("_id");
//   if(user){
//     query.user_id=user._id;
//   }else{
//     return {
//          orders:[],
//         currentPage: page,
//         totalPages:0,
//         totalOrders:0

//     }
//   }
// const orders1 = await Order.find({});
//    const topProducts={};

//    for(const order of orders1){
//     for(const item of order.products){
//         if(topProducts[item.name]){
//             topProducts[item.name]+=item.quantity;
//         }else{
//             topProducts[item.name]=item.quantity;
//         }
//     }
//    }
//    let result= Object.entries(topProducts).map(([name,quantity])=>({name,quantity}))
//     result.sort((a,b)=>b.quantity-a.quantity);
//    result= result.slice(0,10);
//     console.table(result);

// const orders1=await Order.find({})
// let topProducts={};
// for(const order of orders1){
//     for(const item of order.products){
//   if(topProducts[item.name]){
//     topProducts[item.name]+=item.quantity;
//   }else{
//     topProducts[item.name]=item.quantity;
//   }
//     }
// }
// let result= Object.entries(topProducts).map(([name,quantity])=>({name,quantity}))
// result.sort((a,b)=>b.quantity-a.quantity)
//  result=result.slice(0,10);
//  console.table(result);


