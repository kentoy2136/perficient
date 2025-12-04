const readline = require("readline");
const dbModule = require("./db.js"); 
const bcrypt = require("bcryptjs");
const createCsvWriter = require("csv-writer").createObjectCsvWriter;
const Table = require("cli-table3");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt) {
  return new Promise((res) => rl.question(prompt, (answer) => res(answer)));


}


function printTable(headers, rows) {
  const table = new Table({
    head: headers,
    colWidths: headers.map(() => 20),
  });
  rows.forEach(row => table.push(row));
  console.log(table.toString());
}


async function ensureDefaultAccounts() {
  return new Promise((resolve) => {
    
    dbModule.db.get(`SELECT * FROM users WHERE username = ?`, ["kent"], (err, row) => {
      if (!row) {
        const hash = bcrypt.hashSync("123", 8);
        dbModule.addUser("kent", hash, "admin", () => resolve());
      } else resolve();
    });
  });
}


async function start() {
  await ensureDefaultAccounts();

  while (true) {
    console.clear();
    console.log("=== PY.PAYROLL SYSTEM ===");
    console.log("1. Login as Admin");
    console.log("2. Login as Manager");
    console.log("3. Login as Employee");
    console.log("4. Exit");
    const choice = (await question("Select option 1-4: ")).trim();

    if (choice === "1") await loginAdmin();
    else if (choice === "2") await loginManagerMenu();
    else if (choice === "3") await loginEmployeeMenu();
    else if (choice === "4") break;
  }
  rl.close();
}


async function loginAdmin() {
  console.log("\n=== ADMIN LOGIN ===");
  const username = (await question("Username: ")).trim();
  const password = (await question("Password: ")).trim();

  if (username === "kent" && password === "123") {
    console.log("Login successful!");
    await adminLoop({ username: "kent", role: "admin" });
  } else {
    console.log("Invalid admin credentials.");
    await pause();
  }
}

async function loginManagerMenu() {
  while (true) {
    console.log("\n=== MANAGER MENU ===");
    console.log("1. Login");
    console.log("2. Sign up");
    console.log("3. Back");
    const ch = (await question("Select option: ")).trim();
    if (ch === "1") await loginUser("manager");
    else if (ch === "2") await signUpUser("manager");
    else if (ch === "3") break;
  }
}

async function loginEmployeeMenu() {
  while (true) {
    console.log("\n=== EMPLOYEE MENU ===");
    console.log("1. Login");
    console.log("2. Sign up");
    console.log("3. Back");
    const ch = (await question("Select option: ")).trim();
    if (ch === "1") await loginUser("employee");
    else if (ch === "2") await signUpUser("employee");
    else if (ch === "3") break;
  }
}

async function loginUser(role) {
  const username = (await question("Username: ")).trim();
  const password = (await question("Password: ")).trim();

  return new Promise((resolve) => {
    dbModule.getUserByUsername(username, async (err, user) => {
      if (err) { console.error(err); return resolve(); }
      if (!user || user.role !== role) {
        console.log("User not found or role mismatch.");
        await pause();
        return resolve();
      }

      if (!bcrypt.compareSync(password, user.password)) {
        console.log("Incorrect password.");
        await pause();
        return resolve();
      }

      console.log(`Login successful! Welcome ${user.username}`);
      if (role === "manager") await managerLoop(user);
      else if (role === "employee") await employeeLoop(user);
      resolve();
    });
  });
}

async function signUpUser(role) {
  const username = (await question("Choose a username: ")).trim();
  const password = (await question("Choose a password: ")).trim();

  if (!username || !password) {
    console.log("Username and password required.");
    await pause();
    return;
  }

  const hash = bcrypt.hashSync(password, 8);
  dbModule.addUser(username, hash, role, (err) => {
    if (err) console.error("Sign up failed:", err.message);
    else console.log(`Sign up successful! You can now login as ${role}.`);
    if (role === "employee") dbModule.addEmployee(username, 500, 0, () => {});
  });
  await pause();
}


async function pause() {
  await question("Press Enter to continue...");
}


async function adminLoop(user) {
  while (true) {
    console.log("\n=== ADMIN MENU ===");
    console.log("1. View all users");
    console.log("2. View all employees payroll");
    console.log("3. Remove Employee");
    console.log("4. Remove Manager");
    console.log("5. Logout");
    const ch = (await question("Select option: ")).trim();
    if (ch === "1") await viewUsers();
    else if (ch === "2") await viewPayroll();
    else if (ch === "3") await removeEmployee();
    else if (ch === "4") await removeManager();
    else if (ch === "5") break;
  }
}


async function managerLoop(user) {
  while (true) {
    console.log("\n=== MANAGER MENU ===");
    console.log("1. View employees");
    console.log("2. Manage employee salary");
    console.log("3. View payroll");
    console.log("4. Logout");
    const ch = (await question("Select option: ")).trim();
    if (ch === "1") await viewEmployees();
    else if (ch === "2") await manageEmployeeSalary();
    else if (ch === "3") await viewPayroll();
    else if (ch === "4") break;
  }
}


async function employeeLoop(user) {
  while (true) {
    console.log("\n=== EMPLOYEE MENU ===");
    console.log("1. View my salary details");
    console.log("2. Export my salary to CSV");
    console.log("3. Logout");
    const ch = (await question("Select option: ")).trim();
    if (ch === "1") await viewMySalary(user);
    else if (ch === "2") await exportMySalaryCSV(user);
    else if (ch === "3") break;
  }
}


async function viewUsers() {
  return new Promise((res) => {
    dbModule.db.all(`SELECT id, username, role FROM users ORDER BY id`, [], (err, rows) => {
      if (err) console.error(err);
      else {
        const tableData = rows.map(r => [r.id, r.username, r.role]);
        printTable(['ID', 'Username', 'Role'], tableData);
      }
      res(pause());
    });
  });
}

async function viewEmployees() {
  return new Promise((res) => {
    dbModule.getEmployees((err, rows) => {
      if (err) console.error(err);
      else if (!rows.length) console.log("No employees.");
      else {
        const tableData = rows.map(r => [
          r.id,
          r.name,
          Number(r.rate).toFixed(2),
          r.days,
          (r.rate * r.days).toFixed(2)
        ]);
        printTable(['ID', 'Name', 'Daily Rate', 'Days', 'Total Salary'], tableData);
      }
      res(pause());
    });
  });
}

async function viewPayroll() {
  return new Promise((res) => {
    dbModule.getPayrollSummary((err, rows) => {
      if (err) console.error(err);
      else if (!rows.length) console.log("No employees.");
      else {
        const tableData = rows.map(r => [
          r.id,
          r.name,
          Number(r.rate).toFixed(2),
          r.days,
          Number(r.total_salary).toFixed(2)
        ]);
        printTable(['ID', 'Name', 'Daily Rate', 'Days', 'Total Salary'], tableData);
        const grand = rows.reduce((s, r) => s + Number(r.total_salary || 0), 0);
        console.log("Grand total payroll: ₱" + grand.toFixed(2));
      }
      res(pause());
    });
  });
}


async function manageEmployeeSalary() {
  await viewEmployees();
  const id = parseInt((await question("Employee ID to update: ")).trim(), 10);
  if (isNaN(id)) return console.log("Invalid ID");
  const rate = parseFloat((await question("New daily rate: ")).trim());
  const days = parseInt((await question("New days worked: ")).trim(), 10);
  if (isNaN(rate) || isNaN(days)) return console.log("Invalid numbers");
  dbModule.updateEmployee(id, rate, days, (err, res) => {
    if (err) console.error(err);
    else console.log("Employee updated.");
  });
}

async function viewMySalary(user) {
  const row = await new Promise(res => {
    dbModule.db.get(`SELECT * FROM employees WHERE name = ? LIMIT 1`, [user.username], (err, r) => {
      if (err) console.error(err);
      res(r || null);
    });
  });

  if (!row) return console.log("No record found."), await pause();

  printTable(
    ['ID', 'Name', 'Daily Rate', 'Days', 'Total Salary'],
    [[row.id, row.name, Number(row.rate).toFixed(2), row.days, (row.rate * row.days).toFixed(2)]]
  );

  await pause();
}

async function exportMySalaryCSV(user) {
  const row = await new Promise(res => {
    dbModule.db.get(`SELECT * FROM employees WHERE name = ? LIMIT 1`, [user.username], (err, r) => {
      if (err) console.error(err);
      res(r || null);
    });
  });
  if (!row) return console.log("No record found."), await pause();

  const csvWriter = createCsvWriter({
    path: `${user.username}_salary.csv`,
    header: [
      { id: "id", title: "ID" },
      { id: "name", title: "Name" },
      { id: "rate", title: "Daily Rate" },
      { id: "days", title: "Days" },
      { id: "total", title: "Total Salary" },
    ],
  });

  await csvWriter.writeRecords([{
    id: row.id,
    name: row.name,
    rate: Number(row.rate).toFixed(2),
    days: row.days,
    total: (row.rate * row.days).toFixed(2)
  }]);
  console.log(`Exported salary to ${user.username}_salary.csv`);
  await pause();
}


async function removeEmployee() {
  await viewEmployees();
  const id = parseInt((await question("Enter Employee ID to remove: ")).trim(), 10);
  if (isNaN(id)) return console.log("Invalid ID"), await pause();

  dbModule.removeEmployee(id, (err, res) => {
    if (err) console.error(err);
    else console.log("Employee removed successfully.");
  });
  await pause();
}


async function removeManager() {
  return new Promise(async (resolve) => {
    dbModule.db.all(`SELECT id, username FROM users WHERE role = 'manager'`, [], async (err, rows) => {
      if (err) console.error(err);
      else if (!rows.length) console.log("No managers.");
      else {
        const tableData = rows.map(r => [r.id, r.username]);
        printTable(['ID', 'Username'], tableData);

        const id = parseInt((await question("Enter Manager ID to remove: ")).trim(), 10);
        if (isNaN(id)) return console.log("Invalid ID"), resolve();

        dbModule.db.run(`DELETE FROM users WHERE id = ? AND role = 'manager'`, [id], (err) => {
          if (err) console.error(err);
          else console.log("Manager removed successfully.");
        });
      }
      resolve(await pause());
    });
  });
}


start();
