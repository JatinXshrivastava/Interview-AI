import mongoose from "mongoose"; 

const userSchema = new mongoose.Schema({
    username : {
        type : String , 
        unique : [true, "username already taken"] , 
        required : true 
    } ,
    email : {
        type : String , 
        unique : [true , "user with this email-id already exists"],
        required : true 
    },
    password : {
        type : String , 
        required : true 
    }
})


export const userModel = mongoose.model("users" , userSchema) ; 