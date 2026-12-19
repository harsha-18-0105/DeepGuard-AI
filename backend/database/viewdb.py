import sqlite3
import pandas as pd
import base64
import os

# Connect to the database
conn = sqlite3.connect('backend/deepguard.db')

# 1. Print the basic history log
df = pd.read_sql_query("SELECT id, filename, verdict, confidence, timestamp FROM verification_history", conn)
print("--- DATABASE RECORDS ---")
print(df)
print("\n")

# 2. Extract and save the actual images
print("--- EXTRACTING IMAGES ---")
output_dir = 'extracted_images'
os.makedirs(output_dir, exist_ok=True)

# Fetch rows that actually contain image data
cursor = conn.cursor()
cursor.execute("SELECT id, filename, cropped_face, gradcam_overlay FROM verification_history")
rows = cursor.fetchall()

for row in rows:
    row_id, filename, cropped_b64, gradcam_b64 = row
    
    # The string looks like "data:image/jpeg;base64,xxxxxx" 
    # We need to split off the prefix and decode the base64 part
    
    if cropped_b64 and "," in cropped_b64:
        b64_data = cropped_b64.split(",")[1]
        with open(os.path.join(output_dir, f"scan_{row_id}_face.jpg"), "wb") as fh:
            fh.write(base64.b64decode(b64_data))
            
    if gradcam_b64 and "," in gradcam_b64:
        b64_data = gradcam_b64.split(",")[1]
        with open(os.path.join(output_dir, f"scan_{row_id}_heatmap.jpg"), "wb") as fh:
            fh.write(base64.b64decode(b64_data))

    print(f"Extracted images for scan {row_id} ({filename}) to the '{output_dir}' folder!")

conn.close()
