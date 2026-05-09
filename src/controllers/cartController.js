const Cart = require('../models/Cart');
const Product = require('../models/Product');

// @desc    Add item to cart
// @route   POST /api/cart
// @access  Private
const addToCart = async (req, res, next) => {
    try {
        const { productId, quantity = 1 } = req.body;
        const userId = req.user._id;

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ status: 'Error', message: 'Product not found' });
        }

        let cart = await Cart.findOne({ user: userId });

        if (!cart) {
            // Create new cart
            cart = await Cart.create({
                user: userId,
                items: [{ product: productId, quantity, price: product.price }],
            });
        } else {
            // Check if item already exists
            const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);

            if (itemIndex > -1) {
                // Item exists, increment quantity
                cart.items[itemIndex].quantity += quantity;
            } else {
                // Item does not exist, add to items array
                cart.items.push({ product: productId, quantity, price: product.price });
            }
            await cart.save();
        }

        // Populate product details before returning so the frontend can display name/image/price
        await cart.populate('items.product', 'name images price currency stock');
        res.status(200).json({ status: 'Success', data: cart });
    } catch (error) {
        next(error);
    }
};

// @desc    Remove item from cart
// @route   DELETE /api/cart/:itemId
// @access  Private
const removeFromCart = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const productId = req.params.itemId; // Here itemId is actually the productId

        const cart = await Cart.findOne({ user: userId });

        if (!cart) {
            return res.status(404).json({ status: 'Error', message: 'Cart not found' });
        }

        cart.items = cart.items.filter(item => item.product.toString() !== productId);
        await cart.save();

        await cart.populate('items.product', 'name images price currency stock');
        res.status(200).json({ status: 'Success', data: cart });
    } catch (error) {
        next(error);
    }
};

// @desc    Update cart item quantity
// @route   PUT /api/cart/:itemId
// @access  Private
const updateQuantity = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const productId = req.params.itemId; // Here itemId is actually the productId
        const { quantity } = req.body;

        if (quantity < 1) {
            return res.status(400).json({ status: 'Error', message: 'Quantity cannot be less than 1' });
        }

        const cart = await Cart.findOne({ user: userId });

        if (!cart) {
            return res.status(404).json({ status: 'Error', message: 'Cart not found' });
        }

        const itemIndex = cart.items.findIndex(item => item.product.toString() === productId);

        if (itemIndex > -1) {
            cart.items[itemIndex].quantity = quantity;
            await cart.save();
            await cart.populate('items.product', 'name images price currency stock');
            res.status(200).json({ status: 'Success', data: cart });
        } else {
            res.status(404).json({ status: 'Error', message: 'Item not found in cart' });
        }
    } catch (error) {
        next(error);
    }
};

// @desc    Get user's cart
// @route   GET /api/cart
// @access  Private
const getCart = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const cart = await Cart.findOne({ user: userId }).populate('items.product', 'name images price currency stock');

        if (!cart) {
            return res.status(200).json({ status: 'Success', data: { user: userId, items: [], totalPrice: 0 } });
        }

        res.status(200).json({ status: 'Success', data: cart });
    } catch (error) {
        next(error);
    }
};

// @desc    Clear user's cart
// @route   DELETE /api/cart
// @access  Private
const clearCart = async (req, res, next) => {
    try {
        const userId = req.user._id;
        const cart = await Cart.findOne({ user: userId });

        if (cart) {
            cart.items = [];
            await cart.save();
        }

        res.status(200).json({ status: 'Success', message: 'Cart cleared' });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    addToCart,
    removeFromCart,
    updateQuantity,
    getCart,
    clearCart,
};
