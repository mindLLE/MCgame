import json
import os
import random
import socket
from flask import Flask, jsonify, render_template

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(BASE_DIR, 'data', 'companies.json'), 'r', encoding='utf-8') as f:
    COMPANIES = json.load(f)


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/companies/random')
def random_companies():
    selected = random.sample(COMPANIES, min(10, len(COMPANIES)))
    return jsonify(selected)


def get_local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '127.0.0.1'


if __name__ == '__main__':
    ip = get_local_ip()
    port = int(os.environ.get('PORT', 8081))
    is_local = os.environ.get('PORT') is None
    print('\n' + '='*50)
    print('  💹 시가총액 맞추기 게임')
    print('='*50)
    if is_local:
        print(f'  로컬:        http://localhost:{port}')
        print(f'  같은 와이파이: http://{ip}:{port}')
    print('='*50 + '\n')
    app.run(host='0.0.0.0', debug=is_local, port=port)
