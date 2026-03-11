from flask import Flask, request, jsonify
from flask_cors import CORS
import os
from dotenv import load_dotenv
import requests
from bakong_khqr.khqr import KHQR

load_dotenv()

app = Flask(__name__)
CORS(app)

config_data = {
    "price": " ",
    "currency": "USD"
}

khqr_client = KHQR(bakong_token=os.getenv("BAKONG_TOKEN"))

@app.route('/api/config', methods=['GET'])
def get_config():
    return jsonify(config_data)

@app.route('/api/config', methods=['POST'])
def update_config():
    global config_data
    data = request.json
    if not data or 'price' not in data or 'currency' not in data:
        return jsonify({"error": "Missing price or currency"}), 400
    config_data = {
        "price": data['price'],
        "currency": data['currency']
    }
    return jsonify({"message": "Config updated", "config": config_data})

@app.route('/api/generate-khqr', methods=['GET'])
def generate_khqr():
    try:
        qr_string = khqr_client.create_qr(
            bank_account=os.getenv("ACCOUNT_ID", "your_id@bank"),
            merchant_name="Bakong Tester",
            merchant_city="Phnom Penh",
            amount=float(config_data['price']),
            currency=config_data['currency'],
            store_label="Mobile Shop",
            phone_number="85512345678",
            bill_number=f"INV-{os.urandom(4).hex()}",
            terminal_label="POS-01"
        )
        
        md5 = khqr_client.generate_md5(qr_string)
        
        return jsonify({
            "qrData": qr_string,
            "md5": md5,
            "amount": config_data['price'],
            "currency": config_data['currency']
        })
    except Exception as e:
        print(f"Error generating KHQR: {e}")
        return jsonify({"error": str(e)}), 500

def send_telegram_notification(message):
    bot_token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")
    if not bot_token or not chat_id:
        return False
    try:
        url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
        payload = {"chat_id": chat_id, "text": message, "parse_mode": "HTML"}
        requests.post(url, json=payload)
        return True
    except Exception:
        return False

@app.route('/api/check-payment', methods=['POST'])
def check_payment_status():
    data = request.json
    md5 = data.get('md5')
    if not md5:
        return jsonify({"error": "Missing md5"}), 400
    try:
        status = khqr_client.check_payment(md5)
        details = {}
        if status == "PAID":
            try:
                details = khqr_client.get_payment(md5) or {}
                from datetime import datetime
                now = datetime.now()
                sender_name = details.get('senderName') or details.get('fromAccountName') or 'Customer'
                sender_acc = details.get('fromAccountId') or details.get('senderAccount') or 'Unknown'
                amount = details.get('amount') or '0.00'
                currency = details.get('currency') or 'USD'
                
                msg = (f"💰 <b>PAYMENT SUCCESSFUL</b> 💰\n\n"
                       f"👤 <b>Name:</b> {sender_name}\n"
                       f"🏦 <b>Account:</b> {sender_acc}\n"
                       f"💵 <b>Amount:</b> {amount} {currency}\n"
                       f"🔖 <b>MD5:</b> <code>{md5}</code>\n"
                       f"📅 <b>Date:</b> {now.strftime('%d/%m/%Y')}\n"
                       f"⏰ <b>Time:</b> {now.strftime('%I:%M:%S %p')}\n\n"
                       f"🎉 <i>Verified by Python Backend.</i>")
                send_telegram_notification(msg)
            except Exception:
                pass
                
        return jsonify({
            "status": status, 
            "md5": md5,
            "details": details
        })
    except Exception as e:
        print(f"Error checking MD5 {md5}: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/notify-telegram', methods=['POST'])
def notify_telegram():
    data = request.json
    message = data.get('message', 'New payment transaction detected!')
    bot_token = os.getenv("TELEGRAM_BOT_TOKEN")
    chat_id = os.getenv("TELEGRAM_CHAT_ID")

    if not bot_token or not chat_id:
        return jsonify({"error": "Telegram config missing"}), 500

    try:
        url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
        payload = {
            "chat_id": chat_id,
            "text": message,
            "parse_mode": "HTML"
        }
        response = requests.post(url, json=payload)
        return jsonify({"success": True, "response": response.json()})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
