import { ObjectId } from 'mongodb';
import 'dotenv/config';  
import express from'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';


const app = express();
// import app from './app';
// 2ta middleware
app.use(cors());
app.use(express.json());

const PORT = 5000


const client = new MongoClient(process.env.MONGO_DB);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

const mongoClient = await connectToMongoDB()
export const db = mongoClient .db('ai_project')

const allPackagesCollections = db.collection("addpackage");
const bookingCollection = db.collection("customerbookingrequest");
// const userCollection = db.collection("user");
// const wishlistCollections = db.collection("wishlist");
const eventCollection = db.collection("events");
const paymentCollection = db.collection("payments");

// ---- Stripe (lazy init so the server still boots without a key) ----
let stripeClient = null;
const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripeClient) stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripeClient;
};
// Booking amounts are stored in BDT (৳). Override with STRIPE_CURRENCY if your
// Stripe account cannot charge BDT (e.g. "usd" — amounts are sent as-is).
const STRIPE_CURRENCY = (process.env.STRIPE_CURRENCY || "bdt").toLowerCase();

// manager addpackages
app.post('/manager/addpackages',  async(req, res)=> {
  const addData = {...req.body, 
    createdAt: new Date(),
  }
  const result = await allPackagesCollections.insertOne(addData)
  console.log("serveradddata", result)
  res.send({message: "Add api working"})
})

// For Homepage
// api for category
// category r array creation
app.get("/api/categories", async (req, res) => {
  try {
    // Product মডেল থেকে সব ডকুমেন্টের মধ্যে unique category নামগুলো বের করি
    const categories = await allPackagesCollections
    .aggregate([
        { $group: { _id: "$category" } },   // ক্যাটাগরি অনুযায়ী গ্রুপ
        { $project: { _id: 0, name: "$_id" } } // ফরম্যাট ঠিক করা
      ])
      .toArray();
        res.status(200).json(categories);
  } catch (error) {
    console.error("Category Filter Error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// product filter according to category
// app.get("/api/products", async (req, res) => {
//   try {
//     // ইউআরএল থেকে query parameter নিয়ে নিই (যেমন: ?category=Electronics)
//     const { category } = req.query;

//     // ফিল্টার অবজেক্ট তৈরি করি
//     //  let filter = { status: "Approved" };
  
//     let filter = {status: "Approved"};
//     if (category) {
//       filter.category = category; // যদি category পাঠানো হয়, তাহলে শুধু ওই ক্যাটাগরির প্রোডাক্ট আনি
//     }

//     // ডাটাবেজ থেকে প্রোডাক্ট খুঁজি
//     const products = await allEquipCollections.find(filter).toArray();

//     // ফলাফল ক্লায়েন্টকে পাঠাই
//     res.status(200).json(products);
//   } catch (error) {
//     console.error("Product Filter Error:", error);
//     res.status(500).json({ message: "Server error" });
//   }
// });

//  for all catering packages page
app.get('/allpackages', async (req, res) => {
  console.log("🔍 Full query params:", req.query);
  try {
    const search =(req.query.search || "").trim();
    const category = (req.query.category || "").trim();

    const query = {status: "Approved"};
    // const query = { status: { $regex: "^approved$", $options: "i" } };

    // 🔎 নাম দিয়ে search (title = legacy shape, equipmentName = current shape)
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = { $regex: safe, $options: 'i' };
      query.$or = [{ title: regex }, { packageName: regex }];
    }

    // 📂 category filter (case-insensitive exact match)
    if (category && category !== "all") {
      query.category = { $regex: `^${category}$`, $options: 'i' };
    }

    console.log("📝 Search query:", query);

    const result = await allPackagesCollections
      .find(query)
      .sort({ _id: -1 })
      .toArray();

    console.log("✅ Found:", result.length, "All packagess from data");
    res.json(result);
  } catch (error) {
    console.error('Error in /allpackages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// package Details page
app.get('/allpackages/:id', async(req,res) =>{
  const {id} =req.params;
  const result = await allPackagesCollections.findOne({_id:new ObjectId(id)})
//  console.log(id, 'equipid')
// newly added
if (!result) {
  return res.status(404).json({ error: 'Equip not found' });  // ⭐ এটা দিন
}
  // res.json(result)
  res.status(200).json(result);
})

// customer booking data for bookmodal
app.post("/api/customer/mybookings",  async (req, res) => {
    const bookingData = req.body;
    console.log(bookingData, 'serverCustomersbookingData');

const result = await bookingCollection.insertOne(bookingData)
  console.log("servercustomerbookingdata", result)
  res.send({message: "booking api working"})
})

// customer booking request id page
app.get("/api/customer/mybookings/user/:userId", async(req, res) => {
  // const { customerId } = req.query;
  // const  userId  = req.user?.id || customerId;
  // const result = await OrderCollections.find({ customerId:userId}).toArray();
  // res.json(result);
try {
    const { userId } = req.params;
    console.log(userId, 'customer booking userId')
    if (!userId) return res.status(400).json({ error: 'userId required' });

    const result = await bookingCollection.find({userId}).toArray();
    res.json(result);
  } catch (err) {
    console.error('❌ myorders error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }

});

// booking details of customer
app.get('/api/customer/mybookings/:id', async(req,res) =>{
  const {id} =req.params;
 
  const result = await bookingCollection.findOne({_id:new ObjectId(id)})
//  console.log(id, 'customerbookingid')
// newly added
if (!result) {
  return res.status(404).json({ error: 'customerbookingid not found' });  // ⭐ এটা দিন
}
  // res.json(result)
  res.status(200).json(result);
})

// customer bookings delete
app.delete("/api/customer/mybookings/:id", async(req, res) =>{
const {id} = req.params;

// // //  if get id then go to mongodoc for delete query
// // // for particular id selection 
//  const query = {_id : new ObjectId(id)}
 const result = await bookingCollection.deleteOne({_id:new ObjectId(id)});

res.json(result)
});

// // for Update booking data
 app.patch("/api/customer/mybookings/:id", async (req, res) => {
const {id} = req.params
const updatedData = req.body
console.log(updatedData, 'server updated data')
const result = await  bookingCollection.updateOne(
  {_id: new ObjectId(id)},
  {$set: updatedData}
)
res.json(result)
 })

//  Manager section

// managerbooking page
app.get("/api/manager/bookings/:managerId", async(req, res) => {
  // const { customerId } = req.query;
  // const  userId  = req.user?.id || customerId;
  // const result = await OrderCollections.find({ customerId:userId}).toArray();
  // res.json(result);
try {
    const managerId =  req.params.managerId || req.query.managerId
    console.log(managerId, 'manager booking userId')
    if (!managerId) return res.status(400).json({ error: 'managerId required' });

    const result = await bookingCollection.find({managerId}).toArray();
    res.json(result);
  } catch (err) {
    console.error('❌ myorders error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }

});
// manager events list (driven by Confirmed bookings)
app.get("/api/manager/events/:managerId", async (req, res) => {
  try {
    const { managerId } = req.params;
    if (!managerId) return res.status(400).json({ error: "managerId required" });

    const result = await eventCollection
      .find({ managerId })
      .sort({ eventDate: 1, createdAt: -1 })
      .toArray();
    res.json(result);
  } catch (err) {
    console.error("❌ manager events error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// progressbar r status update

// const bookingCollection = db.collection("bookings");
// const eventCollection  = db.collection("events");   // 👈 declare করা থাকতে হবে

app.patch("/api/manager/bookings/:bookingId/bookingStatus", async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { bookingStatus, managerId } = req.body;
    console.log(bookingId, bookingStatus, managerId, 'bookingstatus and managerId')

    const ALLOWED = ["Pending", "Confirmed", "Preparation", "In Progress", "Completed"];
    if (!bookingStatus || !ALLOWED.includes(bookingStatus))
      return res.status(400).json({ error: "Invalid status value" });
    if (!ObjectId.isValid(bookingId))
      return res.status(400).json({ error: "Invalid bookingId" });
    if (!managerId)
      return res.status(400).json({ error: "managerId required" });

    const booking = await bookingCollection.findOne({
      _id: new ObjectId(bookingId),
      managerId,
    });
    console.log(managerId, 'booking for managerId')
    if (!booking) return res.status(404).json({ error: "Booking not found" });

    const ORDER = ["Pending", "Confirmed", "Preparation", "In Progress", "Completed"];
    // case-insensitive normalization
    // const curStatus = ORDER.find(s => s.toLowerCase() === String(booking.bookingStatus || "Pending").toLowerCase()) || "Pending";
    const curRaw = booking.bookingStatus ?? booking.status ?? "Pending";
const curStatus = ORDER.find(s => s.toLowerCase() === String(curRaw).toLowerCase()) || "Pending";
    const currentIdx = ORDER.indexOf(curStatus);
    const nextIdx = ORDER.indexOf(bookingStatus);

    if (nextIdx === -1 || nextIdx <= currentIdx)
      return res.status(400).json({ error: `Cannot move from "${booking.status}" to "${bookingStatus}"` });

    // ✅ Booking update
    const updated = await bookingCollection.findOneAndUpdate(
      { _id: new ObjectId(bookingId), managerId },
      { $set: { bookingStatus, updatedAt: new Date() } },
      { returnDocument: "after" }
    );

    // ✅ Confirmed হলে event insert (eventCollection declare করা আছে ধরে)
    let event = null;
    if (bookingStatus === "Confirmed") {
      // Avoid duplicate events for the same booking
      const alreadyEvent = await eventCollection.findOne({
        bookingId: new ObjectId(bookingId),
        managerId,
      });

      if (alreadyEvent) {
        event = alreadyEvent;
        await bookingCollection.updateOne(
          { _id: new ObjectId(bookingId) },
          { $set: { eventId: alreadyEvent._id } }
        );
      } else {
        const newEvent = {
          bookingId: new ObjectId(bookingId),
          managerId,
          customerId: booking.userId ?? booking.customerId ?? null,
          title: booking.packageName || "Catering Event",
          packageName: booking.packageName ?? "",
          category: booking.category ?? "",
          customerName: booking.customerName ?? "",
          customerEmail: booking.customerEmail ?? "",
          customerPhone: booking.customerPhone ?? "",
          location: booking.customerLocation ?? "",
          eventDate: booking.eventDate || null,
          guests: booking.quantity ?? null,
          amount: booking.totalPrice ?? null,
          bookingStatus: bookingStatus,
          paymentStatus: booking.paymentStatus,
          status: "Scheduled",
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const evRes = await eventCollection.insertOne(newEvent);
        event = { ...newEvent, _id: evRes.insertedId };
console.log (newEvent, 'newevent')
        await bookingCollection.updateOne(
          { _id: new ObjectId(bookingId) },
          { $set: { eventId: evRes.insertedId } }
        );
        console.log("✅ Event created:", evRes.insertedId, "for booking", bookingId);
      }
    } else if (booking.eventId) {
      // Keep the linked event in sync with the booking progress
      const EVENT_STATUS = {
        Preparation: "Preparing",
        "In Progress": "In Progress",
        Completed: "Completed",
      };
      if (EVENT_STATUS[bookingStatus]) {
        await eventCollection.updateOne(
          { _id: new ObjectId(booking.eventId) },
          {
            $set: {
              status: EVENT_STATUS[bookingStatus],
              bookingStatus: bookingStatus,
              updatedAt: new Date(),
            },
          }
        );
      }
    }

    return res.status(200).json({
      message: "Booking status updated",
      booking: updated.value ?? updated,
      event,
    });
  } catch (err) {
    console.error("❌ PATCH booking status error:", err);
    return res.status(500).json({ error: "Internal Server Error", detail: err.message });
  }
});

// progress bar end

// manager payments post from bookingrequestpregresscard 
// payment and success page
// app.post("/api/checkout_sessions", async (req, res) => {
//   try {
//     const paymentData = req.body;
//     console.log(paymentData, 'serverCustomersPaymentData');

//     // ✅ ভ্যালিডেশন (চেক করুন sessionId আছে কিনা, নাহলে ডুপ্লিকেট এড়াতে)
//     if (!paymentData.sessionId) {
//       return res.status(400).json({ error: 'sessionId is required' });
//     }
// console.log(paymentData.sessionId, "paymentId")
//  // ডুপ্লিকেট চেক (যদিও unique index থাকলেও এটি optional)
//     const existing = await paymentCollection.findOne({ sessionId: paymentData.sessionId });
//     if (existing) {
//       return res.status(409).json({ error: 'Payment already exists' });
//     }

//     const result = await paymentCollection.insertOne(paymentData);
//   //   //  res.json(result)
//   //   // ✅ সফল হলে রেসপন্স পাঠান
//     res.status(201).json(result);
    
//   } catch (error) {
//   // //   // ❌ এরর হলেও কিন্তু রেসপন্স পাঠাতে হবে, নাহলে ক্লায়েন্ট হ্যাং করবে!
//     console.error('❌ Payment save error:', error.message);
    
//   // //   // ডুপ্লিকেট এরর (E11000) হ্যান্ডেল করুন
//     if (error.code === 11000) {
//       return res.status(409).json({ error: 'Payment already exists' });
//     }
    
//     res.status(500).json({ error: error.message });
//   }
// });
// =================================================================
// 1) POST /api/checkout_sessions
//    শুধু CASE B — sessionId সহ (success page থেকে Paid update/insert)
// =================================================================
app.post("/api/checkout_sessions", async (req, res) => {
  try {
    const paymentData = req.body;
    console.log(paymentData, "serverCustomersPaymentData");

    const { sessionId, bookingId } = paymentData;

    // ---------- B1: bookingId দিয়ে existing record খুঁজে update ----------
    if (bookingId && ObjectId.isValid(bookingId)) {
      const existingByBooking = await paymentCollection.findOne({
        bookingId: new ObjectId(bookingId),
      });

      if (existingByBooking) {
        // bookingId কে spread থেকে বাদ — ObjectId টাইপ যেন নষ্ট না হয়
        const { bookingId: _ignore, ...rest } = paymentData;

        const updated = await paymentCollection.findOneAndUpdate(
          { _id: existingByBooking._id },
          { $set: { ...rest, updatedAt: new Date() } },
          { returnDocument: "after" }
        );

        console.log("✅ Payment updated:", existingByBooking._id);
        return res.status(200).json(updated.value ?? updated);
      }
    }

    // ---------- B2: sessionId দিয়ে duplicate check ----------
    if (sessionId) {
      const existing = await paymentCollection.findOne({ sessionId });
      if (existing) {
        return res.status(409).json({ error: "Payment already exists" });
      }
    }

    // ---------- B3: Insert fallback — string bookingId → ObjectId ----------
    const insertDoc = {
      
      ...paymentData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (insertDoc.bookingId && ObjectId.isValid(insertDoc.bookingId)) {
      insertDoc.bookingId = new ObjectId(insertDoc.bookingId);
    }

    const result = await paymentCollection.insertOne(insertDoc);
    console.log("✅ Payment inserted:", result.insertedId);
    res.status(201).json(result);
  } catch (error) {
    console.error("❌ Payment save error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({ error: "Payment already exists" });
    }

    res.status(500).json({ error: error.message });
  }
});


// =================================================================
// 2) GET /api/customer/payment
//    query দিয়ে fetch — customerId / managerId / bookingId / customerEmail
// =================================================================
app.get("/api/customer/payment", async (req, res) => {
  try {
    const { customerId, managerId, bookingId, customerEmail } = req.query;

    if (!customerId && !managerId && !bookingId && !customerEmail) {
      return res.status(400).json({
        error:
          "At least one of customerId, managerId, bookingId, customerEmail is required",
      });
    }

    const filter = {};

    if (customerId) filter.customerId = customerId;
    if (managerId) filter.managerId = managerId;
    if (customerEmail) filter.customerEmail = customerEmail;

    if (bookingId) {
      if (!ObjectId.isValid(bookingId)) {
        return res.status(400).json({ error: "Invalid bookingId" });
      }
      filter.bookingId = new ObjectId(bookingId);
    }

    const result = await paymentCollection
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    res.json(result);
  } catch (error) {
    console.error("❌ Error fetching payments:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});


// app.post("/api/checkout_sessions", async (req, res) => {
//   try {
//     const paymentData = req.body;
//     console.log(paymentData, "serverCustomersPaymentData");

//     const { sessionId, bookingId, managerId, customerId } = paymentData;

   
//    if (bookingId && ObjectId.isValid(bookingId)) {
//   const existingByBooking = await paymentCollection.findOne({
//     bookingId: new ObjectId(bookingId),
//   });

//   if (existingByBooking) {
 
//     const { bookingId: _ignore, ...rest } = paymentData;
//     const updated = await paymentCollection.findOneAndUpdate(
//       { _id: existingByBooking._id },
//       { $set: { ...rest, updatedAt: new Date() } },
//       { returnDocument: "after" }
//     );
//     return res.status(200).json(updated.value ?? updated);
//   }
// }

// // sessionId দিয়ে duplicate check
// const existing = await paymentCollection.findOne({ sessionId });
// if (existing) {
//   return res.status(409).json({ error: "Payment already exists" });
// }


// const insertDoc = {
//   ...paymentData,
//   createdAt: new Date(),
//   updatedAt: new Date(),
// };
// if (insertDoc.bookingId && ObjectId.isValid(insertDoc.bookingId)) {
//   insertDoc.bookingId = new ObjectId(insertDoc.bookingId);
// }
// const result = await paymentCollection.insertOne(insertDoc);
// res.status(201).json(result);



// // -----------------------------------------------------------------
// app.get("/api/customer/payment", async (req, res) => {
//   try {
//     const { customerId, managerId, bookingId, customerEmail } = req.query;

//     if (!customerId && !managerId && !bookingId && !customerEmail) {
//       return res.status(400).json({
//         error:
//           "At least one of customerId, managerId, bookingId, customerEmail is required",
//       });
//     }

//     const filter = {};
//     if (customerId) filter.customerId = customerId;
//     if (managerId) filter.managerId = managerId;
//     if (customerEmail) filter.customerEmail = customerEmail;
//     if (bookingId) {
//       if (!ObjectId.isValid(bookingId)) {
//         return res.status(400).json({ error: "Invalid bookingId" });
//       }
//       filter.bookingId = new ObjectId(bookingId);
//     }

//     const result = await paymentCollection
//       .find(filter)
//       .sort({ createdAt: -1 })
//       .toArray();

//     res.json(result);
//   } catch (error) {
//     console.error("Error fetching payments:", error);
//     res.status(500).json({ error: "Internal server error" });
//   }
// });


 


  


    
 





// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
app.get('/', (req, res) => {
  res.send('Hello World!')
})

app.listen(PORT, () => {
 
  console.log(`Example app listening on port ${PORT}`)
})
export default app;