import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcrypt';
import session from 'express-session';
import bbcode from 'bbcodejs';

import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';

const window = new JSDOM('').window;
const purify = createDOMPurify(window);



//npm install express ejs mysql2 bcrypt  used to start this.

const parser = new bbcode.Parser();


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
app.get('/', isUserAuthenticated, async (req, res) => {
  const [rows] = await pool.query('SELECT gamesteamid FROM bookmarks WHERE userName = ?', [req.session.userName]);
  const saved = rows.map(r => String(r.gamesteamid));
  const [games] = await pool.query('SELECT gamesteamId, title FROM gameList');
  //code for the front page game

  let idOfGame = listOfGames();
  let idGameName = `https://store.steampowered.com/api/appdetails?appids=${idOfGame}`;

  //[NOTE]: gameTitle → 730 → data → name how game title API works.

  let newsURL = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/?appid=${idOfGame}&count=5&maxlength=300&format=json`;
  //`https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/?appid=${idOfGame}&count=5&maxlength=0&format=json`; max length set to 0?

  try{
      const news = await fetch(newsURL);
      const gameName = await fetch(idGameName);
      if(!news.ok || !gameName.ok){
        throw new Error("Couldn't grab the news nor game name!");
      }
      let newsReturnedData = await news.json();
      let gameTitle = await gameName.json();
      //console.log(newsReturnedData.appnews.newsitems);
      res.render('home.ejs', {errorMessage: 'IT WORKED?!', listOfTheNEWS: newsReturnedData, nameOfGame: gameTitle[idOfGame].data.name, imageHeader: gameTitle[idOfGame].data.header_image, ID: idOfGame, saved, games});
    } catch(err){
        console.log(err);
        if(err instanceof TypeError){
            console.log("Error");
        } else {
            res.render('home.ejs', {errorMessage: "Doesn't work... Waaaaa!", listOfTheNEWS: "News machine broke...", gameName: idGameName, saved, games});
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
    res.render('newUser.ejs', {error: ''});
});

app.post('/createUser', async (req, res) => {
    let username = req.body.username;
    let password = req.body.password;

    //validate on the server too, the browser checks can be skipped
    if(!username || !password || !/^[A-Za-z0-9_]{3,20}$/.test(username) || password.length < 6 || password.length > 50){
        return res.render('newUser.ejs', {error: 'Username must be 3-20 letters, numbers or underscores and password 6-50 characters.'});
    }

    //username must not already be taken
    const [existing] = await pool.query('SELECT username FROM tableOfUsers WHERE username = ?', [username]);
    if(existing.length > 0){
        return res.render('newUser.ejs', {error: 'That username is taken.'});
    }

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

//Single game page:
/* I might remove this [v] */
app.get('/listingForGame', (req, res) => {
    res.render('listingForGame.ejs');
});

app.get('/news/:appid/:gid', isUserAuthenticated, async (req, res) => {
    
    let appid = req.params.appid;
    let gid = req.params.gid;

    let singleNewsURL = `https://api.steampowered.com/ISteamNews/GetNewsForApp/v0002/?appid=${appid}&count=5&maxlength=0&format=json`;
    //sicne we make a API call we still need to find it!
    try{
        const news = await fetch(singleNewsURL);
        if(!news.ok){
            throw new Error("Couldn't grab the article!");
        }
         
        let newsInfo = await news.json();
        
        let selectedNews = newsInfo.appnews.newsitems.find(
            article => article.gid === gid
            //[^]simple a parameter! Article could be ANYTHING just need to term to grab said info.
            //This is looking for what the the gid from our last api call.
        );
        

        if(!selectedNews){
            return res.status(404).send("News article not found!");
        }

        let commentsQuery = `
            SELECT commentId, appId, comment, gid, author
            FROM comments
            WHERE appId = ? AND gid = ?
        `;

        const [comments] = await pool.query(commentsQuery, [appid, gid]);

        const [rows] = await pool.query('SELECT gamesteamid FROM bookmarks WHERE userName = ?', [req.session.userName]);
                const convertedhtml = parser.toHTML(selectedNews.contents);
        //const clean = purify.sanitize(convertedhtml);
        const clean = purify.sanitize(selectedNews.contents);
        
        res.render('listingForGame.ejs', {comments, description: clean , newsData: selectedNews, appid, saved: rows.map(r => String(r.gamesteamid))});
    } catch (error){
      console.error(error);
      res.status(500).send("Something went wrong!");
    }
});

app.post('/news/:appid/:gid/comments',isUserAuthenticated, async (req, res) => {
 
    let appid = req.params.appid;
    let gid = req.params.gid;

    let comment = req.body.comment;
    let author = req.session.userName;

    if(!comment || comment.trim() === ''){
        return res.status(400).send("Comment cannot be empty");
    }

    try{
        await pool.query(
            'INSERT INTO comments (comment, appid, gid, author) VALUES (?, ?, ?, ?)',
            [comment.trim(), appid, gid, author]
        );
        res.redirect(`/news/${appid}/${gid}`);
    } catch (error){
        console.error(error);
        res.status(500).send("Couldn't sumbit comment!");
    }
});

//Profile page: shows your bookmarks
app.get('/profile', isUserAuthenticated, async (req, res) => {
    try{
    let query = 'SELECT b.gamesteamid, g.title FROM bookmarks b LEFT JOIN gameList g ON b.gamesteamid = g.gamesteamId WHERE b.userName = ?';
    const [rows] = await pool.query(query, [req.session.userName]);
    
    //Getting all comment for this user only!
    
    let commentsQuery = 
        `SELECT commentId, appId, comment, gid, author
         FROM comments
         WHERE author = ?`;

    const [comments] = await pool.query(commentsQuery, [req.session.userName]);


    res.render('profile.ejs', {userName: req.session.userName, comments: comments, bookmarks: rows});
    } catch(error){
        console.error(error);
        res.status(500).send("Couldn't load your profile!");
    }
});

app.post('/deleteComment/:commentId', isUserAuthenticated, async (req, res) => {
    let commentId = req.params.commentId;
    let userName = req.session.userName;

    try {
        await pool.query(
            'DELETE FROM comments WHERE commentId = ? AND author = ?',
            [commentId, userName]
        );

        res.sendStatus(200);

    } catch (error) {
        console.error(error);
        res.status(500).send("Couldn't delete comment!");
    }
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

/*Game steam ID's for news feed. */
function listOfGames(){
     const choicesOfGameIDs = [
       70,
       220,
       730,
       12120,
       3240220,
       12210,
       764300,
       440,
       2767030,
       1938090,
       10180,
       202970,
       359550,
       22380,
       1091500
     ];
     
     let placeNum = Math.floor(Math.random() * choicesOfGameIDs.length);
     return choicesOfGameIDs[placeNum];
}
