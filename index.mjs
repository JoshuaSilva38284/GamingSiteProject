import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';

//npm install express ejs mysql2 bcrypt  used to start this.


const app = express();

app.set('view engine', 'ejs');
app.use(express.static('public'));

//for Express to get values using the POST method
app.use(express.urlencoded({extended:true}));

//setting up database connection pool, replace values in red
const pool = mysql.createPool({
    host: "hcm4e9frmbwfez47.cbetxkdyhwsb.us-east-1.rds.amazonaws.com",
    user: "bblti4p3hvc8sa7m",
    password: "avjakhhsad7ph5ey",
    database: "fyq4jvb1qag8jv8y",
    connectionLimit: 10,
    waitForConnections: true
});


app.set('trust proxy', 1) //trust first proxy

app.use(session({
    secret: 'fellow-gamer',
    resave: false,
    saveUninitialized: true,
}));

//routes
app.get('/', /*isUserAuthenticated,*/ async (req, res) => {
  const [rows] = await pool.query('SELECT gamesteamid FROM bookmarks WHERE userName = ?', [req.session.userName]);
  const saved = rows.map(r => String(r.gamesteamid));
  //code for the front page game
  let newsURL = "https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/?appid=70&count=5&maxlength=300&format=json";

  try{
      const news = await fetch(newsURL);
      if(!news.ok){
        throw new Error("Couldn't grab the news. Im sorry. so very sorry... :(");
      }
      let newsReturnedData = await news.json();
      console.log(newsReturnedData.appnews.newsitems);
      res.render('home.ejs', {errorMessage: 'IT WORKED?!', listOfTheNEWS: newsReturnedData, saved});
    } catch(err){
        console.log(err);
        if(err instanceof TypeError){
            console.log("Error");
        } else {
            res.render('home.ejs', {errorMessage: "Doesn't work... Waaaaa! ~O~", listOfTheNEWS: "Its broken.. sorry :(", saved});
        }
    }
});

app.get('/login', (req, res) => {
  res.render('login.ejs', {error: ''});
});

app.post('/login', async (req, res) => {
  //if they have the right username and password. Ill let them see the page to the not list.

  //getting entered/guesses
  //username and password
  let userName = req.body.username;
  let passWord = req.body.password;

  //select user that matchs username
  let checkUserQuery = `SELECT * FROM tableOfUsers WHERE username = ?`;

  let params = [userName];

  let [ rows ] = await pool.query(checkUserQuery, params);

  //If no user is found we know they typed in wrong username
  if(rows.length > 0 && await bcrypt.compare(passWord, rows[0].password)){ //IMPORTANT await!!!

      req.session.authenticated = true;
      req.session.role = 'tableOfUsers';
      req.session.userName = userName;
      //fetch from POST: https://id.twitch.tv/oauth2/token?client_id=abcdefg12345&client_secret=hijklmn67890&grant_type=client_credentials
      
      /*const response = await fetch("https://example.org/post", {
        method: "POST",
        // Automatically converted to "username=example&password=password"
        }); */

      //req.session.apiKey = (Somes from top link response.)

      res.redirect('/');
  } else {
      res.render('login.ejs', {error: 'Wrong username or password!'});
  }
});

app.get('/newUser', (req, res) => {
    res.render('newUser.ejs');
});

app.post('/createUser', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    let createUserSql = `INSERT INTO tableOfUsers (username, password) 
               VALUES (?, ?)`;

    let hashedPassword = await bcrypt.hash(password, 10);

    let params = [username, hashedPassword];

    const [rows] = await pool.query(createUserSql, params);

      res.render('login.ejs', {success: 'Now Sign in!'});
});

app.get('/quotesList', isUserAuthenticated, async (req, res) => {

 /*if(req.session.authenticated){ */

    let query = 'SELECT * FROM quotes';
    const [rows] = await pool.query(query);
    console.log(rows);
    
    res.render('quotes.ejs', {quotes: rows});
 /*} else {
    res.redirect('/login');
 } */
});


app.get('/listingForGame', async (req, res) => {
    const [rows] = await pool.query('SELECT gamesteamid FROM bookmarks WHERE userName = ?', [req.session.userName]);
    res.render('listingForGame.ejs', {saved: rows.map(r => String(r.gamesteamid))});
});

app.post('/bookmark/:id', isUserAuthenticated, async (req, res) => {
    const params = [req.session.userName, req.params.id];
    const [result] = await pool.query('DELETE FROM bookmarks WHERE userName = ? AND gamesteamid = ?', params);
    if (result.affectedRows === 0) {
        await pool.query('INSERT INTO bookmarks (userName, gamesteamid) VALUES (?, ?)', params);
    }
    res.end();
});

app.get('/logout', isUserAuthenticated, async (req, res) => {
    //Destory lock box of user.
    req.session.destroy(callback => {
        //redirect back to login.
        res.redirect('/');
    })

});

app.get("/dbTest", async(req, res) => {
  try {
        const [rows] = await pool.query("SELECT CURDATE()");
        res.send(rows);
    } catch (err) {
        console.error("Database error:", err);
        res.status(500).send("Database error!");
    }
});//dbTest

app.listen(3000, ()=>{
    console.log("Express server running")
});

//middleware Function

function isUserAuthenticated(req, res, next){
      if(req.session.authenticated){
        next();
      } else {
        res.redirect('/login');
      }
}

async function listMaker(){
    for(let i = 0; i < 10; i++){
        let listingInfo = await fetch(``);
    }
}
