import os
from PIL import Image, ImageDraw, ImageFont

# Set up image dimensions
img_w, img_h = 1440, 800
img = Image.new('RGB', (img_w, img_h), color=(248, 250, 252))
draw = ImageDraw.Draw(img)

font_dir = os.path.join(os.environ['LOCALAPPDATA'], 'Microsoft', 'Windows', 'Fonts')

# Load fonts - using TH Sarabun IT 9 (THSarabunIT๙)
try:
    font_title = ImageFont.truetype(os.path.join(font_dir, "THSarabunIT๙ Bold.ttf"), 50)
    font_header = ImageFont.truetype(os.path.join(font_dir, "THSarabunIT๙.ttf"), 40)
    font_text = ImageFont.truetype(os.path.join(font_dir, "THSarabunIT๙.ttf"), 32) # slightly reduced to fit width
    font_bold = ImageFont.truetype(os.path.join(font_dir, "THSarabunIT๙ Bold.ttf"), 38)
except Exception as e:
    print("Error loading fonts:", e)
    # Fallback if font fails
    font_title = ImageFont.load_default()
    font_header = ImageFont.load_default()
    font_text = ImageFont.load_default()
    font_bold = ImageFont.load_default()

# Colors
color_input = (219, 234, 254)   # Blue-100
color_input_border = (59, 130, 246) # Blue-500
color_process = (254, 243, 199) # Amber-100
color_process_border = (245, 158, 11) # Amber-500
color_output = (209, 250, 229)  # Emerald-100
color_output_border = (16, 185, 129) # Emerald-500
color_text = (15, 23, 42)

def draw_box(draw, xy, text, font_header, font_text, bg_color, border_color):
    x, y, w, h = xy
    # Draw shadow
    draw.rounded_rectangle([x+4, y+4, x+w+4, y+h+4], radius=15, fill=(203, 213, 225))
    # Draw main box
    draw.rounded_rectangle([x, y, x+w, y+h], radius=15, fill=bg_color, outline=border_color, width=3)
    
    lines = text.split('\n')
    header = lines[0]
    
    # Draw header centered
    draw.text((x + w/2, y + 20), header, fill=border_color, font=font_bold, anchor="mt")
    
    # Draw line under header
    draw.line([x+30, y+70, x+w-30, y+70], fill=border_color, width=2)
    
    # Draw list items
    y_text = y + 90
    for line in lines[1:]:
        if line.strip() == "":
            y_text += 10 # smaller gap for empty lines
        else:
            # check if it's a sub-indent (starts with space)
            indent = 50 if line.startswith("  ") else 25
            draw.text((x + indent, y_text), line.strip(), fill=color_text, font=font_text)
            y_text += 38 # Adjust spacing for TH Sarabun

def draw_arrow(draw, start, end):
    # Arrow line
    draw.line([start, end], fill=(148, 163, 184), width=4)
    # Arrow head
    draw.polygon([end, (end[0]-15, end[1]-10), (end[0]-15, end[1]+10)], fill=(148, 163, 184))

# Title
title = "โมเดลการดำเนินงานระบบ E-Attendance (โรงเรียนบ้านกาหยี)"
draw.text((img_w/2, 35), title, fill=(30, 64, 175), font=font_title, anchor="mt")
subtitle = "ลดภาระงานครูด้วยเทคโนโลยีดิจิทัล (Input - Process - Output)"
draw.text((img_w/2, 85), subtitle, fill=(71, 85, 105), font=font_header, anchor="mt")

# Layout
box_w = 410 # Increased box width from 380 to 410 to completely avoid overflow
box_h = 500  
y_start = 160

# Input Box
x_input = 40
input_text = "INPUT (ปัจจัยนำเข้า)\n\n• ข้อมูลสถิตินักเรียน (รายชั้น)\n\n• ข้อมูลรายการเมนูอาหารประจำวัน\n\n• คณะครูเวรผู้รับผิดชอบ\n\n• ระบบเครือข่ายอินเทอร์เน็ต\n\n• อุปกรณ์สมาร์ทโฟน/คอมพิวเตอร์"
draw_box(draw, (x_input, y_start, box_w, box_h), input_text, font_header, font_text, color_input, color_input_border)

# Arrow 1
draw_arrow(draw, (x_input + box_w + 10, y_start + box_h/2), (x_input + box_w + 50, y_start + box_h/2))

# Process Box (PDCA)
x_process = x_input + box_w + 60
process_text = "PROCESS (กระบวนการ - PDCA)\n\n[P] - วางแผนและวิเคราะห์ปัญหา\n  ออกแบบ UX/UI ให้ตอบโจทย์\n\n[D] - พัฒนาระบบ Single Entry\n  เชื่อมต่อ Cloud (Firebase)\n\n[C] - ทดสอบระบบจริง (ครูเวร)\n  ตรวจสอบตัวเลขและแจ้งเตือน\n\n[A] - ปรับปรุงแก้ไข (Batch Print)\n  อัปเดตระบบให้สมบูรณ์ 100%"
draw_box(draw, (x_process, y_start, box_w, box_h), process_text, font_header, font_text, color_process, color_process_border)

# Arrow 2
draw_arrow(draw, (x_process + box_w + 10, y_start + box_h/2), (x_process + box_w + 50, y_start + box_h/2))

# Output Box
x_output = x_process + box_w + 60
output_text = "OUTPUT (ผลลัพธ์)\n\n• ประมวลผลและสรุปยอดอัตโนมัติ\n  (มาเรียน/ขาดเรียน/ร้อยละ)\n\n• แจ้งเตือนเข้า LINE Bot ทันที\n\n• เอกสารรายงาน PDF รูปแบบได้มาตรฐาน\n  (Mobile & Desktop Parity)\n\n• ส่งออกเป็นไฟล์ Excel รายเดือน\n\n• ลดเวลาการทำงานของครูได้ 90%"
draw_box(draw, (x_output, y_start, box_w, box_h), output_text, font_header, font_text, color_output, color_output_border)

# Footer
footer = "ออกแบบและพัฒนาเพื่อ: แบบฟอร์มรายงานผลการลดภาระ 69"
draw.text((img_w/2, img_h - 60), footer, fill=(148, 163, 184), font=font_text, anchor="mt")

img.save('e_attendance_model.png')
print("Image saved successfully as e_attendance_model.png")
