const User = require(`${__models}/users`);  

exports.helloWorld = async (req, res) => {
    try {

        console.log("Hello World From User Controller.");

        return responseHandler.success(
            res,
            userObj,
            "Hello World From User Controller.",
            201
        );
    } catch (error) {
        console.log("Error in signUp:", error);
        return responseHandler.error(res, error);
    }
};
