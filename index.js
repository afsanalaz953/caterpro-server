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
 console.log(id, 'equipid')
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
 console.log(id, 'customerbookingid')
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

 


  

  //   const result = await bookingCollection.insertOne(bookingData);
  // //   //  res.json(result)
  // //   // ✅ সফল হলে রেসপন্স পাঠান
  //   res.status(201).json(result);
    
 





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