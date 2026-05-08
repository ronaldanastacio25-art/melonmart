const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const PORT = process.env.PORT || 3000;

const DB_FILE = 'melonmart.db';
let db;

async function initDatabase() {
    return new Promise((resolve, reject) => {
        db = new sqlite3.Database(DB_FILE, (err) => {
            if (err) {
                reject(err);
                return;
            }

            // Enable foreign key support for SQLite
            db.run('PRAGMA foreign_keys = ON;');

            // Create tables
            db.serialize(() => {
                db.run(`
                    CREATE TABLE IF NOT EXISTS orders (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        customer_name TEXT NOT NULL,
                        customer_contact TEXT NOT NULL,
                        customer_address TEXT NOT NULL,
                        total DECIMAL(10,2) NOT NULL,
                        placed_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    )
                `);

                db.run(`
                    CREATE TABLE IF NOT EXISTS order_items (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        order_id INTEGER NOT NULL,
                        product_name TEXT NOT NULL,
                        product_price DECIMAL(10,2) NOT NULL,
                        quantity INTEGER NOT NULL,
                        line_total DECIMAL(10,2) NOT NULL,
                        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
                    )
                `, (err) => {
                    if (err) {
                        reject(err);
                    } else {
                        resolve(db);
                    }
                });
            });
        });
    });
}

app.use(express.json());
app.use(express.static('public')); 

const products = [
    { id: 1, name: "Watermelon", price: 90 },
    { id: 2, name: "Honeydew", price: 150 },
    { id: 3, name: "Sweet Melon", price: 120 }
];

let cart = [];
let customerInfo = null;

app.post('/api/cart', (req, res) => {
    const { productId, customer, quantity = 1 } = req.body;

    if (customer && customer.name && customer.contact && customer.address) {
        customerInfo = customer;
    }

    const qty = Number.isInteger(quantity) && quantity > 0 ? quantity : 1;
    const product = products.find(p => p.id === productId);

    if (!product) {
        return res.status(404).json({ message: "Product not found" });
    }

    const existingItem = cart.find(item => item.product.id === productId);

    if (existingItem) {
        existingItem.quantity += qty;
    } else {
        cart.push({
            product,
            quantity: qty
        });
    }

    res.json({
        message: "Added to cart",
        cartSize: cart.length,
        cart: cart
    });
});

app.get('/api/cart', (req, res) => {
    res.json(cart);
});

app.delete('/api/cart/:productId', (req, res) => {
    const productId = parseInt(req.params.productId, 10);

    if (!Number.isInteger(productId)) {
        return res.status(400).json({ message: 'Invalid product ID.' });
    }

    const itemIndex = cart.findIndex(item => item.product.id === productId);
    if (itemIndex === -1) {
        return res.status(404).json({ message: 'Product not found in cart.' });
    }

    cart.splice(itemIndex, 1);
    res.json({ message: 'Item removed from cart.', cart });
});

app.get('/api/cart-details', (req, res) => {
    const total = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
    res.json({
        customer: customerInfo,
        cart,
        total
    });
});

app.get('/api/orders', async (req, res) => {
    try {
        if (!db) {
            return res.status(500).json({ message: 'Database not initialized.' });
        }

        db.all(`
            SELECT o.id AS order_id,
                   o.customer_name,
                   o.customer_contact,
                   o.customer_address,
                   o.total,
                   o.placed_at,
                   i.product_name,
                   i.product_price,
                   i.quantity,
                   i.line_total
            FROM orders o
            JOIN order_items i ON i.order_id = o.id
            ORDER BY o.placed_at DESC, o.id DESC
        `, [], (err, rows) => {
            if (err) {
                console.error('Error fetching orders:', err);
                return res.status(500).json({ message: 'Could not fetch orders.' });
            }

            const ordersMap = new Map();
            for (const row of rows) {
                if (!ordersMap.has(row.order_id)) {
                    ordersMap.set(row.order_id, {
                        orderId: row.order_id,
                        customer: {
                            name: row.customer_name,
                            contact: row.customer_contact,
                            address: row.customer_address,
                        },
                        total: Number(row.total),
                        placedAt: row.placed_at,
                        items: []
                    });
                }
                ordersMap.get(row.order_id).items.push({
                    productName: row.product_name,
                    productPrice: Number(row.product_price),
                    quantity: row.quantity,
                    lineTotal: Number(row.line_total)
                });
            }

            res.json(Array.from(ordersMap.values()));
        });
    } catch (error) {
        console.error('Error fetching orders:', error);
        res.status(500).json({ message: 'Could not fetch orders.' });
    }
});

app.post('/api/order', async (req, res) => {
    if (!customerInfo || cart.length === 0) {
        return res.status(400).json({ message: "Cart is empty or customer information is missing." });
    }

    if (!db) {
        return res.status(500).json({ message: 'Database not initialized.' });
    }

    const total = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

    db.run(
        'INSERT INTO orders (customer_name, customer_contact, customer_address, total, placed_at) VALUES (?, ?, ?, ?, datetime("now"))',
        [customerInfo.name, customerInfo.contact, customerInfo.address, total],
        function(err) {
            if (err) {
                console.error('Error saving order:', err);
                return res.status(500).json({ message: 'Could not save order.' });
            }

            const orderId = this.lastID;

            // Insert order items
            const itemPromises = cart.map(item => {
                return new Promise((resolve, reject) => {
                    db.run(
                        'INSERT INTO order_items (order_id, product_name, product_price, quantity, line_total) VALUES (?, ?, ?, ?, ?)',
                        [orderId, item.product.name, item.product.price, item.quantity, item.product.price * item.quantity],
                        function(err) {
                            if (err) reject(err);
                            else resolve();
                        }
                    );
                });
            });

            Promise.all(itemPromises).then(() => {
                cart = [];
                customerInfo = null;
                res.json({ message: "Order placed successfully", order: { orderId, total, items: cart } });
            }).catch(error => {
                console.error('Error saving order items:', error);
                res.status(500).json({ message: 'Could not save order items.' });
            });
        }
    );
});

app.delete('/api/orders/:orderId', async (req, res) => {
    const orderId = parseInt(req.params.orderId, 10);

    if (!db) {
        return res.status(500).json({ message: 'Database not initialized.' });
    }

    if (isNaN(orderId)) {
        return res.status(400).json({ message: 'Invalid order ID.' });
    }

    db.serialize(() => {
        db.run('DELETE FROM order_items WHERE order_id = ?', [orderId], function(err) {
            if (err) {
                console.error('Error deleting order items:', err);
                return res.status(500).json({ message: 'Could not delete order items.' });
            }

            db.run('DELETE FROM orders WHERE id = ?', [orderId], function(err) {
                if (err) {
                    console.error('Error deleting order:', err);
                    return res.status(500).json({ message: 'Could not delete order.' });
                }

                if (this.changes === 0) {
                    return res.status(404).json({ message: 'Order not found.' });
                }

                res.json({ message: 'Order deleted successfully.' });
            });
        });
    });
});

initDatabase()
    .then(database => {
        db = database;
        app.listen(PORT, () => {
            console.log(`Server running on http://localhost:${PORT}`);
        });
    })
    .catch(error => {
        console.error('Could not initialize database:', error);
        process.exit(1);
    });