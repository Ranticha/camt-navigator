# Budget Verification — Module 2 (CAMT Navigator)

Prototype แบบ dependency-free (HTML + vanilla JS) ที่สร้างจากไฟล์ Figma "Main (Copy)" โดยตรง: ข้อความ ตัวเลข และโครงสร้างทุกหน้าอิงตามดีไซน์

## เปิดใช้งาน
```
python3 -m http.server 8765   # แล้วเปิด http://localhost:8765/
node tests/smoke.js           # ทดสอบข้อมูล/การเชื่อมโยง
```

## หน้าทั้งหมด (hash routes)
`#/home` รายการคำขอ · `#/action` รายการที่ต้องดำเนินการทันที · `#/detail/p2` รายละเอียดคำขอ · `#/reduced` ตอบรับยอดปรับลด · `#/approved` สรุปอนุมัติแล้ว · `#/notifications` · `#/classify` · `#/completeness` · `#/ai` · `#/draft` · `#/draft/list` · `#/pending` · `#/meeting`

## หลักการเชื่อมข้อมูล (real-time)
state เดียว (`js/store.js`, เก็บใน localStorage) — แก้ "กรอบงบประมาณ" ด้วยปุ่ม **แก้ไขกรอบงบ** (ต้องระบุเหตุผล) แล้วยอดเกินกรอบ, %, ยอดที่ต้องตัด, แถบในกรอบ/เกินกรอบ, โหมดร่าง และโหมดประชุมอัปเดตพร้อมกัน
กฎตัวเลข: ไม่ใช้สัญลักษณ์ ฿ — ใช้ "บาท" ต่อท้าย, ทศนิยม 2 ตำแหน่ง
