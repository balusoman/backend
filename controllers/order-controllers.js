import Order from "../models/order.js";

const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  } catch (err) {
    console.error("Get orders error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const deleteOrder = async (req, res) => {
  const orderId = req.params.id;
  try {
    const deletedOrder = await Order.findByIdAndDelete(orderId);
    if (!deletedOrder) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json({ success: true, message: "Order deleted successfully" });
  } catch (err) {
    console.error("Delete order error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const updateTrackingInfo = async (req, res) => {
  const orderId = req.params.orderId;
  const { trackingId, orderStatus } = req.body;

  try {
    const statusTextMap = {
      Placed: "Order has been placed",
      Processing: "Order is processing",
      Shipped: "Order has been shipped",
      Delivered: "Order has been delivered",
      Cancelled: "Order has been cancelled",
      Returned: "Order has been returned",
    };

    const formattedStatus =
      ["Placed", "Processing", "Shipped", "Delivered", "Cancelled", "Returned"].find(
        (s) => s.toLowerCase() === orderStatus?.toLowerCase()
      ) || orderStatus;

    const description =
      statusTextMap[formattedStatus] || `Order has been ${formattedStatus}`;
    const now = new Date();
    const date = now.toISOString().split("T")[0];
    const time = now.toISOString().split("T")[1].split(".")[0];

    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (formattedStatus.toLowerCase() === "cancelled") {
      const alreadyHasStatus = order.trackingHistory?.some(
        (item) => item.status?.toLowerCase() === "cancelled"
      );

      if (!alreadyHasStatus) {
        await Order.updateOne(
          { _id: orderId },
          {
            $push: {
              trackingHistory: {
                status: formattedStatus,
                description,
                date,
                time,
                completed: true,
              },
            },
            $set: { orderStatus: formattedStatus },
          }
        );
      } else {
        await Order.updateOne(
          { _id: orderId, "trackingHistory.status": { $regex: /^cancelled$/i } },
          {
            $set: {
              "trackingHistory.$.completed": true,
              "trackingHistory.$.description": description,
              "trackingHistory.$.date": date,
              "trackingHistory.$.time": time,
              orderStatus: formattedStatus,
            },
          }
        );
      }
    } else {
      // Find matching item in tracking history by trackingId or status
      const existingItem = order.trackingHistory?.find(
        (item) =>
          (trackingId && item._id?.toString() === trackingId?.toString()) ||
          item.status?.toLowerCase() === formattedStatus?.toLowerCase()
      );

      if (existingItem) {
        await Order.updateOne(
          { _id: orderId, "trackingHistory._id": existingItem._id },
          {
            $set: {
              "trackingHistory.$.status": formattedStatus,
              "trackingHistory.$.completed": true,
              "trackingHistory.$.description": description,
              "trackingHistory.$.date": date,
              "trackingHistory.$.time": time,
              orderStatus: formattedStatus,
            },
          }
        );
      } else {
        await Order.updateOne(
          { _id: orderId },
          {
            $push: {
              trackingHistory: {
                status: formattedStatus,
                description,
                date,
                time,
                completed: true,
              },
            },
            $set: { orderStatus: formattedStatus },
          }
        );
      }

      // Mark all previous statuses in the order chain as completed
      const statusOrder = ["Placed", "Processing", "Shipped", "Delivered"];
      const currentIndex = statusOrder.indexOf(formattedStatus);
      if (currentIndex > 0) {
        const previousStatuses = statusOrder.slice(0, currentIndex);
        const refetchedOrder = await Order.findById(orderId);
        for (const prevStatus of previousStatuses) {
          const existsInHistory = refetchedOrder.trackingHistory?.some(
            (item) => item.status?.toLowerCase() === prevStatus.toLowerCase()
          );
          if (existsInHistory) {
            // Mark existing entry as completed
            await Order.updateOne(
              {
                _id: orderId,
                "trackingHistory.status": { $regex: new RegExp(`^${prevStatus}$`, "i") },
              },
              {
                $set: {
                  "trackingHistory.$.completed": true,
                },
              }
            );
          } else {
            // Add the missing previous status as completed
            const prevDescription =
              statusTextMap[prevStatus] || `Order has been ${prevStatus}`;
            await Order.updateOne(
              { _id: orderId },
              {
                $push: {
                  trackingHistory: {
                    status: prevStatus,
                    description: prevDescription,
                    date,
                    time,
                    completed: true,
                  },
                },
              }
            );
          }
        }
      }

      // Remove any cancelled tracking history entries when updating to a non-cancelled status
      await Order.updateOne(
        { _id: orderId },
        {
          $pull: {
            trackingHistory: {
              status: { $regex: /^cancelled$/i },
            },
          },
        }
      );
    }

    const updatedOrder = await Order.findById(orderId);
    res.json({ success: true, data: updatedOrder });
  } catch (err) {
    console.error("Update tracking info error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const returnOrder = async (req, res) => {
  const { orderId } = req.params;
  const { returnReason, returnComments } = req.body;

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    if (order.orderStatus === "Returned") {
      return res.status(400).json({ success: false, message: "Order is already marked as returned" });
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0];
    const time = now.toISOString().split("T")[1].split(".")[0];
    const description = `Order return requested: ${returnReason || "Reason not specified"}`;

    await Order.updateOne(
      { _id: orderId },
      {
        $set: {
          orderStatus: "Returned",
          returnReason: returnReason || "Other reason",
          returnComments: returnComments || "",
          returnRequestedAt: now,
        },
        $push: {
          trackingHistory: {
            status: "Returned",
            description,
            date,
            time,
            completed: true,
          },
        },
      }
    );

    const updatedOrder = await Order.findById(orderId);
    res.json({ success: true, message: "Order marked as returned successfully", data: updatedOrder });
  } catch (err) {
    console.error("Return order error:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

const getReturnedOrders = async (req, res) => {
  try {
    const orders = await Order.find({ orderStatus: "Returned" }).sort({ updatedAt: -1 });
    res.json({ success: true, data: orders });
  } catch (err) {
    console.error("Get returned orders error:", err);
    res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export default {
  getAllOrders,
  deleteOrder,
  updateTrackingInfo,
  returnOrder,
  getReturnedOrders,
};
