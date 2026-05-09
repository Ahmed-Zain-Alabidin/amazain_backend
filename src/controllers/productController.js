const Product = require('../models/Product');
const cloudinary = require('../config/cloudinary');

// Utility to upload buffer to Cloudinary
const streamUpload = (buffer) => {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder: 'ecommerce/products' },
            (error, result) => {
                if (result) {
                    resolve(result);
                } else {
                    reject(error);
                }
            }
        );
        const { Readable } = require('stream');
        Readable.from(buffer).pipe(stream);
    });
};

// @desc    Create a product
// @route   POST /api/products
// @access  Private (Seller/Admin)
const createProduct = async (req, res, next) => {
    try {
        const { name, description, price, category, stock } = req.body;
        const seller = req.user._id;

        // Ensure user is seller or admin
        if (req.user.role !== 'seller' && req.user.role !== 'admin') {
            return res.status(403).json({ status: 'Error', message: 'Not authorized to create products' });
        }

        let images = [];
        // Handle image uploads
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                const result = await streamUpload(file.buffer);
                images.push(result.secure_url);
            }
        }

        const product = await Product.create({
            name,
            description,
            price,
            category,
            seller,
            stock,
            images,
        });

        res.status(201).json({
            status: 'Success',
            data: product,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all products with filtering & search
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res, next) => {
    try {
        const { name, category, minPrice, maxPrice, sort, page, limit } = req.query;

        // Build query object
        const query = {};

        // Search by name (case-insensitive regex)
        if (name) {
            query.name = { $regex: name, $options: 'i' };
        }

        // Filter by category
        if (category) {
            query.category = category;
        }

        // Filter by price range
        if (minPrice || maxPrice) {
            query.price = {};
            if (minPrice) query.price.$gte = Number(minPrice);
            if (maxPrice) query.price.$lte = Number(maxPrice);
        }

        let mongooseQuery = Product.find(query).populate('category', 'name slug');

        // Sorting
        if (sort) {
            if (sort === 'newest') {
                mongooseQuery = mongooseQuery.sort('-createdAt');
            } else if (sort === 'rating') {
                mongooseQuery = mongooseQuery.sort('-ratings.average');
            } else if (sort === 'price') {
                mongooseQuery = mongooseQuery.sort('price');
            } else if (sort === '-price') {
                mongooseQuery = mongooseQuery.sort('-price');
            } else {
                mongooseQuery = mongooseQuery.sort(sort.split(',').join(' '));
            }
        } else {
            mongooseQuery = mongooseQuery.sort('-createdAt');
        }

        // Pagination
        const pageNum = parseInt(page, 10) || 1;
        const limitNum = parseInt(limit, 10) || 10;
        const startIndex = (pageNum - 1) * limitNum;
        const total = await Product.countDocuments(query);

        mongooseQuery = mongooseQuery.skip(startIndex).limit(limitNum);

        const products = await mongooseQuery;

        res.status(200).json({
            status: 'Success',
            count: products.length,
            pagination: {
                total,
                page: pageNum,
                pages: Math.ceil(total / limitNum)
            },
            data: products,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProductById = async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id)
            .populate('category', 'name slug')
            .populate('seller', 'name email');

        if (!product) {
            return res.status(404).json({ status: 'Error', message: 'Product not found' });
        }

        res.status(200).json({
            status: 'Success',
            data: product,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update a product
// @route   PUT /api/products/:id
// @access  Private (Seller/Admin)
const updateProduct = async (req, res, next) => {
    try {
        let product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ status: 'Error', message: 'Product not found' });
        }

        // Make sure user is product seller or admin
        if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({ status: 'Error', message: 'Not authorized to update this product' });
        }

        // Handle new image uploads if any
        let images = product.images;
        if (req.files && req.files.length > 0) {
            images = []; 
            for (const file of req.files) {
                const result = await streamUpload(file.buffer);
                images.push(result.secure_url);
            }
            req.body.images = images;
        }

        product = await Product.findByIdAndUpdate(req.params.id, req.body, {
            new: true,
            runValidators: true,
        });

        res.status(200).json({
            status: 'Success',
            data: product,
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete a product
// @route   DELETE /api/products/:id
// @access  Private (Seller/Admin)
const deleteProduct = async (req, res, next) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ status: 'Error', message: 'Product not found' });
        }

        // Make sure user is product seller or admin
        if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
            return res.status(403).json({ status: 'Error', message: 'Not authorized to delete this product' });
        }

        await product.deleteOne();

        res.status(200).json({
            status: 'Success',
            message: 'Product removed',
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createProduct,
    getProducts,
    getProductById,
    updateProduct,
    deleteProduct,
};
