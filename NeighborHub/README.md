# NeighborHub (prototype)

## A. Padaganon sa imong computer
1. I-install ang Node.js (version 22.9 o mas bag-o): https://nodejs.org
2. Kopyaha ang `.env.example` ngadto sa bag-ong file nga `.env`. Ilisi ang ADMIN_EMAIL ug ADMIN_PASSWORD (labing menos 8 ka karakter).
3. Sa terminal, sulod sa folder:
       npm install
       npm start
4. Users: http://localhost:3000
   Admin: http://localhost:3000/admin
5. Phone nga naa sa parehong Wi-Fi: gamita ang address nga mogawas sa terminal (e.g. http://192.168.x.x:3000).
   Pang-testing ra ni kay walay HTTPS. Pwede pod i-block sa firewall; i-allow ang Node.js.

Ayaw na i-double click ang index.html. Kinahanglan modagan ang server.

## B. I-online aron maabli sa bisan asa (libre)
1. Database: paghimo og account sa https://neon.com, paghimo og project, kopyaha ang "connection string".
2. Code: i-upload ang folder sa GitHub (AYAW i-upload ang `.env`, `data/`, `node_modules/`).
3. Server: sa https://render.com, New > Web Service, pilia ang imong GitHub repo.
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Instance type: Free
   - Environment variables: `DATABASE_URL` (gikan sa Neon), `ADMIN_EMAIL`, `ADMIN_PASSWORD`
4. Ihatag sa mga tawo ang https link nga ihatag sa Render. Ang admin kay `/admin` sa tumoy.

Importante:
- Kung walay DATABASE_URL sa Render, MAWALA ang data inig restart.
- Ang free nga Render matulog kung walay gamit; ang unang pag-abli dugay (mga 1 minuto).
- Usa ra ka server ang mogamit sa usa ka database. Ayaw padagana ang local ug online nga parehong DATABASE_URL.

## C. Unsaon pag-test
1. Account A sa laptop, Account B sa phone.
2. Si A: Contacts > Add > ibutang ang eksaktong email ni B.
3. Si B: makita na si A sa iyang Contacts.
4. Chat: maghimo og 6-digit PIN ang matag usa, dayon mag-message.

## D. Limitasyon sa prototype
- Walay email verification. Bisan kinsa maka-register gamit ang email sa laing tawo kung wala pa kini naka-register.
- Ang PIN manalipod sa pagtan-aw sa app. Dili ni end-to-end encryption: ang naay access sa database makabasa sa mga mensahe.
- Walay "forgot password".
- Maayo ra sa demo ug gamay nga grupo, dili sa libo-libo ka users.
- Kinahanglan og internet para sa design libraries ug mga hulagway.
- Ang daan nga data sa browser (localStorage) dili mabalhin. Mag-sign up pag-usab.
