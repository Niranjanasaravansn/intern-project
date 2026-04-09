import './config/env.js';
import db from './config/connection.js';

async function alterTable() {
  try {
    await db.execute('ALTER TABLE expenditure_requests MODIFY COLUMN finance_request_id INT NULL');
    console.log('Altered table successfully');
  } catch (e) {
    console.error('Database error:', e);
  }
}

alterTable();