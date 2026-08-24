require('dotenv').config();
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth2').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const { responseHandler } = require(`${__utils}/responseHandler`)
passport.serializeUser((user, done) => {
    done(null, user);
})
passport.deserializeUser(function (user, done) {
    done(null, user);
});
// Google Login Strategy 
passport.use(new GoogleStrategy({
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    // callbackURL:`${process.env.API_BASE_URL}/api/v1/auth/google/callback`, 
    callbackURL: `${process.env.GOOGLE_CALLBACK_URL}`,
    passReqToCallback: true
},
    function (request, accessToken, refreshToken, profile, done) {
        console.log("Google profile ==> ", request?.query);
        profile.state = request?.query?.state || 'defaultState'; // Default state if not provided
        return done(null, profile);
    }
));

// Facebook Login Strategy 
passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_CLIENT_ID,
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    callbackURL: `${process.env.API_BASE_URL}/api/v1/auth/facebook/callback`,
    passReqToCallback: true, // ✅ This enables access to request object

    // callbackURL: `/api/v1/auth/facebook/callback`,
    profileFields: ['id', 'displayName', 'photos', 'email']
}, function (request, accessToken, refreshToken, profile, done) {
    console.log("Facebook profile ==> ", profile);
    console.log("Facebook request query ==> ", request?.query?.state);
    // You can access the state parameter from the request query
    profile.state = request?.query?.state || 'defaultState'; // Default state if not provided
    return done(null, profile);
}));

exports.isAuthorized = (roles) => (req, res, next) => {
    if (!req.user) {
        return responseHandler.unauthorized(res, "Unauthorized access. Please log in.");
    }
    if (!roles.includes(req.user.role)) {
        return responseHandler.unauthorized(res, "Access denied. Insufficient privileges.");
    }
    return next();
};

