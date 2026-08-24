const User = require(`${__models}/users`);
const { responseHandler } = require(`${__utils}/responseHandler`)
exports.isUserExist = async (req,res,next)=>{
    let userExist = await User.findOne({email:req.body.email});
    if(userExist){
        res.json({success:true,message:"User Already Exist",data:userExist});
    }
    next();
}

exports.isAdmin = (req, res, next) => {
    if (req?.user?.role == 'Admin' || req?.user?.role == 'SUPER_ADMIN' || req?.user?.role === 'NAQEEB_ADMIN' || req?.user?.role === 'MARKETING_ADMIN') {
        return next(); // User is an admin, proceed to the next middleware
    }
    return responseHandler.validationError(res, "Access denied, admin privileges required.");
};

exports.isTeacher = (req, res, next) => {
    if (req?.user?.role == 'Teacher' || req?.user?.role == 'SUPER_ADMIN') {
        return next();
    }
    return responseHandler.validationError(res, "Access denied, Teacher privileges required.");
};

exports.isAdminOrTeacher = (req, res, next) => {
    if (req?.user?.role === 'Admin' || req?.user?.role === 'Teacher' || req?.user?.role === 'SUPER_ADMIN' || req?.user?.role === 'NAQEEB_ADMIN' || req?.user?.role === 'MARKETING_ADMIN') {
        return next();
    }
    return responseHandler.validationError(res, "Access denied, admin or teacher privileges required.");
};
