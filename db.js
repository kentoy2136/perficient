
const sqlite3 = require("sqlite3").verbose();
const path = require("path");


const DB_PATH = path.join(__dirname, "payroll.db");
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) console.error("Failed to open database:", err);
  else console.log("SQLite DB opened at", DB_PATH);
});


db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      rate REAL NOT NULL DEFAULT 0,
      days INTEGER NOT NULL DEFAULT 0
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS salary_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER,
      employee_name TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(employee_id) REFERENCES employees(id)
    );
  `);
});


module.exports = {
  db,

  addUser(username, hashedPassword, role, cb) {
    const sql = `INSERT INTO users (username, password, role) VALUES (?, ?, ?)`;
    db.run(sql, [username, hashedPassword, role], function (err) {
      cb(err, { id: this ? this.lastID : null });
    });
  },

  getUserByUsername(username, cb) {
    db.get(`SELECT * FROM users WHERE username = ?`, [username], cb);
  },

  getUserById(id, cb) {
    db.get(`SELECT * FROM users WHERE id = ?`, [id], cb);
  },

  
  addEmployee(name, rate, days, cb) {
    const sql = `INSERT INTO employees (name, rate, days) VALUES (?, ?, ?)`;
    db.run(sql, [name, rate, days], function (err) {
      cb(err, { id: this ? this.lastID : null });
    });
  },

  getEmployees(cb) {
    db.all(`SELECT * FROM employees ORDER BY id`, [], cb);
  },

  getEmployeeById(id, cb) {
    db.get(`SELECT * FROM employees WHERE id = ?`, [id], cb);
  },

  updateEmployee(id, rate, days, cb) {
    const sql = `UPDATE employees SET rate = ?, days = ? WHERE id = ?`;
    db.run(sql, [rate, days, id], function (err) {
      cb(err, { changes: this ? this.changes : 0 });
    });
  },

  updateEmployeeName(id, name, cb) {
    db.run(`UPDATE employees SET name = ? WHERE id = ?`, [name, id], function (err) {
      cb(err, { changes: this ? this.changes : 0 });
    });
  },

  removeEmployee(id, cb) {
    db.run(`DELETE FROM employees WHERE id = ?`, [id], function (err) {
      cb(err, { changes: this ? this.changes : 0 });
    });
  },

  
  addSalaryRequest(employee_id, employee_name, message, cb) {
    const sql = `INSERT INTO salary_requests (employee_id, employee_name, message)
                 VALUES (?, ?, ?)`;
    db.run(sql, [employee_id || null, employee_name, message], function (err) {
      cb(err, { id: this ? this.lastID : null });
    });
  },

  getSalaryRequests(cb) {
    db.all(`SELECT * FROM salary_requests ORDER BY created_at DESC`, [], cb);
  },

  updateRequestStatus(id, status, cb) {
    db.run(`UPDATE salary_requests SET status = ? WHERE id = ?`, [status, id], function (err) {
      cb(err, { changes: this ? this.changes : 0 });
    });
  },

 
  getPayrollSummary(cb) {
    db.all(
      `SELECT id, name, rate, days, (rate * days) AS total_salary
       FROM employees ORDER BY id`,
      [],
      cb
    );
  }
};
