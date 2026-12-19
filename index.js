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
//  const allEquipCollections = db.collection("addequipments");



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