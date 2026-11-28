const mongoose = require("mongoose");
const Payment = require("../models/Payment");

// Create a payment record
exports.createPayment = async (paymentData) => {
    return await Payment.create({
        order: paymentData.order,
        customer: paymentData.customer,
        paymentMethod: paymentData.paymentMethod,
        amount: paymentData.amount,
        transactionReference:
            paymentData.transactionReference || "",
        status: paymentData.status || "Pending",
        notes: paymentData.notes || ""
    });
};

// Get payment by order ID
exports.getPaymentByOrder = async (orderId) => {
    return await Payment.findOne({ order: orderId })
        .populate("order")
        .populate("customer", "name email");
};

// Get all payments
exports.getAllPayments = async () => {
    return await Payment.find()
        .populate("order")
        .populate("customer", "name email")
        .sort({ createdAt: -1 });
};

// Update payment status
exports.updatePaymentStatus = async (
    paymentId,
    status,
    transactionReference
) => {
    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
        throw new Error("Invalid payment ID.");
    }

    const allowedStatuses = [
        "Pending",
        "Paid",
        "Failed",
        "Refunded"
    ];

    if (!allowedStatuses.includes(status)) {
        throw new Error("Invalid payment status.");
    }

    const payment = await Payment.findById(paymentId);

    if (!payment) {
        throw new Error("Payment record not found.");
    }

    payment.status = status;

    if (transactionReference !== undefined) {
        payment.transactionReference =
            String(transactionReference).trim();
    }

    if (status === "Paid") {
        payment.paymentDate =
            payment.paymentDate || new Date();
    } else {
        payment.paymentDate = null;
    }

    await payment.save();

    return payment;
};

// Delete payment
exports.deletePayment = async (paymentId) => {
    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
        throw new Error("Invalid payment ID.");
    }

    const payment = await Payment.findById(paymentId);

    if (!payment) {
        throw new Error("Payment record not found.");
    }

    if (payment.status === "Paid") {
        throw new Error(
            "Paid payment records cannot be deleted."
        );
    }

    await Payment.findByIdAndDelete(paymentId);

    return payment;
};
