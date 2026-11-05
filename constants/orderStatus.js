/**
 * Order Status Constants
 * Defines all possible order and product statuses
 */

const ORDER_STATUS = {
    // Order level statuses
    PENDING: "PENDING",
    ORDERED: "ORDERED",
    CONFIRMED: "CONFIRMED",
    PROCESSING: "PROCESSING",
    SHIPPED: "SHIPPED",
    OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
    DELIVERED: "DELIVERED",
    CANCELLED: "CANCELLED",
    RETURNED: "RETURNED",
    REFUNDED: "REFUNDED",
    FAILED: "FAILED",
    
    // Product/Item level statuses (can differ from order status)
    RETURN_REQUESTED: "RETURN_REQUESTED",
    RETURN_APPROVED: "RETURN_APPROVED",
    RETURN_REJECTED: "RETURN_REJECTED",
    PARTIALLY_DELIVERED: "PARTIALLY_DELIVERED",
    PARTIALLY_CANCELLED: "PARTIALLY_CANCELLED"
};

// Status progression rules
ORDER_STATUS.canTransitionTo = (currentStatus, newStatus) => {
    const transitions = {
        PENDING: ["ORDERED", "CANCELLED", "FAILED"],
        ORDERED: ["CONFIRMED", "PROCESSING", "CANCELLED"],
        CONFIRMED: ["PROCESSING", "CANCELLED"],
        PROCESSING: ["SHIPPED", "CANCELLED"],
        SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
        OUT_FOR_DELIVERY: ["DELIVERED", "RETURNED"],
        DELIVERED: ["RETURN_REQUESTED", "RETURNED"],
        RETURN_REQUESTED: ["RETURNED", "RETURN_APPROVED", "RETURN_REJECTED"],
        CANCELLED: [], // Terminal state
        RETURNED: ["REFUNDED"], // Terminal state
        REFUNDED: [] // Terminal state
    };
    
    return transitions[currentStatus]?.includes(newStatus) || false;
};

// Check if status is cancellable
ORDER_STATUS.isCancellable = (status) => {
    return ["PENDING", "ORDERED", "CONFIRMED", "PROCESSING"].includes(status);
};

// Check if status is returnable
ORDER_STATUS.isReturnable = (status) => {
    return status === "DELIVERED";
};

// Check if status is terminal (cannot be changed)
ORDER_STATUS.isTerminal = (status) => {
    return ["CANCELLED", "RETURNED", "REFUNDED"].includes(status);
};

// Get status display name
ORDER_STATUS.getDisplayName = (status) => {
    const displayNames = {
        PENDING: "Pending",
        ORDERED: "Ordered",
        CONFIRMED: "Confirmed",
        PROCESSING: "Processing",
        SHIPPED: "Shipped",
        OUT_FOR_DELIVERY: "Out for Delivery",
        DELIVERED: "Delivered",
        CANCELLED: "Cancelled",
        RETURNED: "Returned",
        REFUNDED: "Refunded",
        FAILED: "Failed",
        RETURN_REQUESTED: "Return Requested",
        RETURN_APPROVED: "Return Approved",
        RETURN_REJECTED: "Return Rejected",
        PARTIALLY_DELIVERED: "Partially Delivered",
        PARTIALLY_CANCELLED: "Partially Cancelled"
    };
    return displayNames[status] || status;
};

// Get status color/badge class
ORDER_STATUS.getBadgeClass = (status) => {
    const classes = {
        PENDING: "bg-warning",
        ORDERED: "bg-primary",
        CONFIRMED: "bg-info",
        PROCESSING: "bg-info",
        SHIPPED: "bg-primary",
        OUT_FOR_DELIVERY: "bg-primary",
        DELIVERED: "bg-success",
        CANCELLED: "bg-danger",
        RETURNED: "bg-warning",
        REFUNDED: "bg-success",
        FAILED: "bg-danger",
        RETURN_REQUESTED: "bg-info",
        RETURN_APPROVED: "bg-success",
        RETURN_REJECTED: "bg-danger"
    };
    return classes[status] || "bg-secondary";
};

module.exports = ORDER_STATUS;
