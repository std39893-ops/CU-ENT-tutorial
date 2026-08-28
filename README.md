# CU-ENT AI Tutor

เว็บติว CU-ENT แบบ Static-first สำหรับนำขึ้น GitHub Pages ได้ทันที

## จุดเด่น
- Dashboard + AI Priority Engine
- Diagnostic 10 ข้อ
- Adaptive Quiz
- Mock Exam 70 ข้อ / 180 นาที
- AI Tutor แบบ local engine + รองรับ remote backend endpoint
- AI Study Plan 7 วัน
- Analytics: Accuracy, Topic Heatmap, Confidence Pattern, Recent Attempts
- Knowledge Map 5 กลุ่ม
- โปรไฟล์แยกตามอีเมล (localStorage เป็นข้อมูลฝั่งเครื่อง)
- ตรวจโดเมนอีเมลตอนสมัคร (กันอีเมลทิ้ง/อีเมลปลอม) โดยไม่ต้องมี backend
- Export JSON / reset data
- Responsive สำหรับมือถือ

## ข้อมูลข้อสอบ
โหมด Mock ใช้โจทย์ที่สร้างขึ้นสำหรับการฝึก “แนวใกล้เคียง” ไม่ใช่ข้อสอบจริงหรือข้อสอบหลุด และไม่ได้อ้างว่าจะเหมือนสนามจริง

## Deploy GitHub Pages
1. สร้าง GitHub repository ใหม่
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้
3. ไปที่ Settings → Pages
4. Source: Deploy from branch → `main` → `/ (root)`
5. Save

## การตรวจสอบอีเมลตอนสมัคร
เว็บนี้เป็น static site (GitHub Pages) ไม่มี backend ส่งอีเมลเอง จึงไม่สามารถส่งลิงก์ยืนยันแบบ Email Verification ได้ตรง ๆ แต่ระบบใช้วิธีตรวจสอบ **โดเมน** ของอีเมลแทน ซึ่งทำได้ทั้งหมดฝั่ง client ไม่ต้องมี server และไม่ต้องมี API key:

1. **บล็อกโดเมนอีเมลทิ้ง/ชั่วคราว** — เทียบกับ blocklist ของโดเมนอีเมลทิ้งที่รู้จักกันทั่วไป (mailinator, yopmail, 10minutemail ฯลฯ) ปฏิเสธการสมัครถ้าตรง
2. **ตรวจ MX record จริง** — เรียก DNS-over-HTTPS ของ Google (`https://dns.google/resolve`) เพื่อเช็คว่าโดเมนนั้นมีเซิร์ฟเวอร์รับอีเมลอยู่จริง ไม่ใช่โดเมนที่พิมพ์มั่ว ๆ หรือไม่มีอยู่จริง

**สิ่งที่วิธีนี้ยืนยันได้:** โดเมนอีเมลมีอยู่จริงและรับจดหมายได้ ไม่ใช่โดเมนที่สร้างไว้เพื่อทิ้งอีเมลชั่วคราว
**สิ่งที่วิธีนี้ยืนยันไม่ได้:** ว่ากล่องจดหมาย (mailbox) เฉพาะที่กรอกมาเป็นของผู้สมัครจริง หรือมีคนเปิดอ่านอยู่ — ระดับความมั่นใจนี้เทียบเท่าการันตีว่า “ที่อยู่มีอยู่จริง” มากกว่า “มีคนอยู่บ้านหลังนั้นแน่ ๆ”

ถ้าต้องการยืนยันระดับ mailbox จริง ๆ (ส่งลิงก์ให้กดยืนยัน หรือส่งการแจ้งเตือนจริงไปยังอีเมลนั้น) จำเป็นต้องมี backend/serverless ที่ส่งอีเมลได้ (เช่น Firebase Cloud Functions, Resend, SendGrid) เพราะ GitHub Pages ส่งอีเมลเองไม่ได้ — จุดต่อ backend ไว้แล้วที่ Settings → AI Connection สามารถขยายไปทำ endpoint ส่งอีเมลแยกต่างหากได้ในอนาคต

## ต่อ AI จริงอย่างปลอดภัย
GitHub Pages เป็น static hosting จึงไม่ควรฝัง API key ใน `app.js` จุดเชื่อมต่อถูกเตรียมไว้ที่ Settings → AI Connection

Endpoint ของ backend ควรรับ POST รูปแบบ:
```json
{
  "message": "ช่วยวิเคราะห์จุดอ่อน",
  "profile": {
    "name": "...",
    "email": "...",
    "daysLeft": 30,
    "analysis": {}
  }
}
```
และตอบ:
```json
{"reply":"..."}
```

นำ API key ไปเก็บเป็น secret ฝั่ง backend/serverless เช่น Vercel Functions, Cloudflare Workers, Netlify Functions หรือ Firebase Cloud Functions

## อ้างอิงโครงเนื้อหา
คณะวิศวกรรมศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย ระบุ CU-ENT เป็นการสอบแบบ Paper-based Test รวม 70 ข้อ ใช้เวลา 3 ชั่วโมง และเนื้อหาหลัก 5 กลุ่ม ได้แก่ คณิตศาสตร์ ฟิสิกส์ เคมี การเขียนแบบ และพื้นฐานทางวิศวกรรมศาสตร์ในประกาศที่ค้นพบล่าสุด
