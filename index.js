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
// const paymentCollection = db.collection("payment");
// const userCollection = db.collection("user");
// const wishlistCollections = db.collection("wishlist");
// const OrderCollections = db.collection("bookings");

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

    // const query = {status: "Approved"};
    const query = { status: { $regex: "^approved$", $options: "i" } };

    // 🔎 নাম দিয়ে search (title = legacy shape, equipmentName = current shape)
    if (search) {
      const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = { $regex: safe, $options: 'i' };
      query.$or = [{ title: regex }, { equipmentName: regex }];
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
export default app