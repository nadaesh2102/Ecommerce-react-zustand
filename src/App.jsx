import React, { useState, useEffect, useCallback } from 'react';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import axios from 'axios';

// A mock for react-router-dom as it's not available in this environment
// This mock provides basic routing functionality for the single-page app.
const RouterContext = React.createContext({});
const useHistory = () => {
  const { history } = React.useContext(RouterContext);
  return history;
};
const useLocation = () => {
  const { location } = React.useContext(RouterContext);
  return location;
};
const Link = ({ to, children, className }) => {
  const { setLocation } = React.useContext(RouterContext);
  return <a href={to} className={className} onClick={(e) => { e.preventDefault(); setLocation({ pathname: to }); }}>{children}</a>;
};
const Route = ({ path, exact, component: Component }) => {
  const { location } = React.useContext(RouterContext);
  const match = exact ? location.pathname === path : location.pathname.startsWith(path);
  return match ? <Component /> : null;
};
const Switch = ({ children }) => {
  const { location } = React.useContext(RouterContext);
  let matchedChild = null;
  React.Children.forEach(children, child => {
    if (!matchedChild && React.isValidElement(child)) {
      const { path, exact } = child.props;
      const match = exact ? location.pathname === path : location.pathname.startsWith(path);
      if (match) {
        matchedChild = child;
      }
    }
  });
  return matchedChild;
};
const RouterProvider = ({ children }) => {
  // Initialize with a default path. The app logic in AppContent will handle redirects.
  const [location, setLocation] = useState({ pathname: '/' });
  const history = {
    push: (pathname) => setLocation({ pathname }),
  };

  // The popstate listener and pushState are removed to prevent security errors in blob/iframe environments.
  // The routing is now managed entirely within React's state.
  return (
    <RouterContext.Provider value={{
      location, setLocation: (newLoc) => {
        setLocation(newLoc);
        // window.history.pushState(newLoc, '', newLoc.pathname); // This line caused the security error and is removed.
      }, history
    }}>
      {children}
    </RouterContext.Provider>
  );
};


// ---------------- ZUSTAND STORES ---------------- //

// 1. Auth Store: Manages user session
const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      login: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// 2. Cart Store: Manages shopping cart items
const useCartStore = create(
  persist(
    (set) => ({
      cart: [],
      addToCart: (product) =>
        set((state) => {
          const existingProduct = state.cart.find((item) => item.id === product.id);
          if (existingProduct) {
            return {
              cart: state.cart.map((item) =>
                item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
              ),
            };
          }
          return { cart: [...state.cart, { ...product, quantity: 1 }] };
        }),
      removeFromCart: (productId) =>
        set((state) => ({
          cart: state.cart.filter((item) => item.id !== productId),
        })),
      updateQuantity: (productId, quantity) =>
        set((state) => ({
          cart: state.cart.map((item) =>
            item.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item
          ),
        })),
      clearCart: () => set({ cart: [] }),
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// 3. Wishlist Store: Manages user's wishlist
const useWishlistStore = create(
  persist(
    (set) => ({
      wishlist: [],
      toggleWishlist: (product) =>
        set((state) => {
          const isInWishlist = state.wishlist.find((item) => item.id === product.id);
          if (isInWishlist) {
            return { wishlist: state.wishlist.filter((item) => item.id !== product.id) };
          }
          return { wishlist: [...state.wishlist, product] };
        }),
    }),
    {
      name: 'wishlist-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// 4. Order Store: Manages past orders
const useOrderStore = create(
  persist(
    (set) => ({
      orders: [],
      placeOrder: (cartItems, total) =>
        set((state) => ({
          orders: [
            ...state.orders,
            {
              id: new Date().toISOString(),
              date: new Date().toLocaleDateString(),
              items: cartItems,
              total,
            },
          ],
        })),
    }),
    {
      name: 'order-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// 5. User Store: Manages registered users for local auth simulation
const useUserStore = create(
  persist(
    (set, get) => ({
      users: [],
      addUser: (user) => set((state) => ({ users: [...state.users, user] })),
      findUser: (username, password) => {
        return get().users.find(u => u.username === username && u.password === password);
      },
      isUsernameTaken: (username) => {
        return get().users.some(u => u.username === username);
      }
    }),
    {
      name: 'user-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);


// ---------------- API HELPER ---------------- //

const api = axios.create({
  baseURL: 'https://dummyjson.com',
});


// ---------------- UI COMPONENTS ---------------- //

const Navbar = () => {
  const { user, logout } = useAuthStore();
  const { cart } = useCartStore();
  const { wishlist } = useWishlistStore();
  const history = useHistory();

  const handleLogout = () => {
    logout();
    history.push('/login');
  };

  return (
    <nav className="bg-white shadow-md sticky top-0 z-50">
      <div className="container mx-auto px-6 py-3 flex justify-between items-center">
        <Link to="/" className="text-2xl font-bold text-gray-800">E-Commerce Hub</Link>
        <div className="flex items-center space-x-6">
          <Link to="/" className="text-gray-600 hover:text-blue-500">Home</Link>
          <Link to="/wishlist" className="relative text-gray-600 hover:text-blue-500">
            <svg className="h-6 w-6" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor"><path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"></path></svg>
            {wishlist.length > 0 && <span className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">{wishlist.length}</span>}
          </Link>
          <Link to="/cart" className="relative text-gray-600 hover:text-blue-500">
            <svg className="h-6 w-6" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" stroke="currentColor"><path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
            {cart.length > 0 && <span className="absolute -top-2 -right-2 bg-blue-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">{cart.length}</span>}
          </Link>
          {user ? (
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">Hi, {user.firstName}</span>
              <button onClick={handleLogout} className="px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600">Logout</button>
            </div>
          ) : (
            <Link to="/login" className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600">Login</Link>
          )}
        </div>
      </div>
    </nav>
  );
};

const ProductCard = ({ product }) => {
  const { addToCart } = useCartStore();
  const { wishlist, toggleWishlist } = useWishlistStore();
  const isInWishlist = wishlist.some(item => item.id === product.id);

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden transform hover:scale-105 transition-transform duration-300">
      <img className="h-56 w-full object-cover" src={product.thumbnail} alt={product.title} />
      <div className="p-4">
        <h3 className="text-lg font-semibold text-gray-800 h-14">{product.title}</h3>
        <p className="text-gray-600 mt-2">${product.price.toFixed(2)}</p>
        <div className="flex items-center mt-2">
          <span className="text-yellow-500">{'★'.repeat(Math.round(product.rating))}{'☆'.repeat(5 - Math.round(product.rating))}</span>
          <span className="text-gray-500 ml-2 text-sm">({product.rating.toFixed(2)})</span>
        </div>
        <div className="mt-4 flex justify-between items-center">
          <button onClick={() => addToCart(product)} className="px-4 py-2 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600">Add to Cart</button>
          <button onClick={() => toggleWishlist(product)} className={`p-2 rounded-full ${isInWishlist ? 'text-red-500 bg-red-100' : 'text-gray-400 hover:bg-gray-100'}`}>
            <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"></path></svg>
          </button>
        </div>
      </div>
    </div>
  );
};

const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  const pageNumbers = [];
  const maxPagesToShow = 5;

  let startPage = Math.max(1, currentPage - 2);
  let endPage = Math.min(totalPages, currentPage + 2);

  if (currentPage <= 3) {
    startPage = 1;
    endPage = Math.min(totalPages, maxPagesToShow);
  }

  if (currentPage > totalPages - 2) {
    startPage = Math.max(1, totalPages - maxPagesToShow + 1);
    endPage = totalPages;
  }

  for (let i = startPage; i <= endPage; i++) {
    pageNumbers.push(i);
  }

  return (
    <div className="flex justify-center items-center space-x-1 mt-8">
      <button onClick={() => onPageChange(currentPage - 1)} disabled={currentPage === 1} className="px-3 py-2 bg-gray-200 text-gray-700 rounded-md disabled:opacity-50">&laquo; Prev</button>
      {pageNumbers.map((page) => (
        <button
          key={page}
          onClick={() => onPageChange(page)}
          className={`px-3 py-2 rounded-md ${currentPage === page ? 'bg-blue-500 text-white' : 'bg-gray-200 text-gray-700'}`}
        >
          {page}
        </button>
      )
      )}
      <button onClick={() => onPageChange(currentPage + 1)} disabled={currentPage === totalPages} className="px-3 py-2 bg-gray-200 text-gray-700 rounded-md disabled:opacity-50">Next &raquo;</button>
    </div>
  );
};

const ProtectedRoute = ({ component: Component, ...rest }) => {
  const { token } = useAuthStore();
  const history = useHistory();

  useEffect(() => {
    if (!token) {
      history.push('/login');
    }
  }, [token, history]);

  return token ? <Component {...rest} /> : null;
};

const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center px-4">
      <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold">{title}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 text-2xl font-bold">&times;</button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
};

const Toast = ({ message, show, onClose }) => {
  useEffect(() => {
    if (show) {
      const timer = setTimeout(() => {
        onClose();
      }, 3000); // Hide after 3 seconds
      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  if (!show) return null;

  return (
    <div className="fixed bottom-5 right-5 bg-green-500 text-white py-2 px-4 rounded-lg shadow-lg z-50 animate-pulse">
      {message}
    </div>
  );
};


// ---------------- PAGES ---------------- //

const HomePage = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const productsPerPage = 12;

  const fetchProducts = useCallback(async (page) => {
    setLoading(true);
    setError(null);
    try {
      const skip = (page - 1) * productsPerPage;
      const response = await api.get(`/products?limit=${productsPerPage}&skip=${skip}`);
      setProducts(response.data.products);
      setTotalPages(Math.min(5, Math.ceil(response.data.total / productsPerPage)));
    } catch (err) {
      setError('Failed to fetch products. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts(currentPage);
  }, [currentPage, fetchProducts]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  if (loading) return <div className="text-center p-10">Loading products...</div>;
  if (error) return <div className="text-center p-10 text-red-500">{error}</div>;

  return (
    <div className="container mx-auto px-6 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Our Products</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {products.map(product => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={handlePageChange} />
    </div>
  );
};

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuthStore();
  const { findUser } = useUserStore();
  const history = useHistory();

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const foundUser = findUser(username, password);

    if (foundUser) {
      const mockUserResponse = {
        ...foundUser,
        id: Math.floor(Math.random() * 1000),
      };
      const mockToken = `mock-token-${new Date().getTime()}`;

      login(mockUserResponse, mockToken);
      history.push('/');
    } else {
      setError('Invalid username or password. Please try again.');
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-bold text-center text-gray-700">Sign In</h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="text-sm font-bold text-gray-600 block">Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full p-2 border border-gray-300 rounded mt-1" required />
          </div>
          <div>
            <label className="text-sm font-bold text-gray-600 block">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full p-2 border border-gray-300 rounded mt-1" required />
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-md text-white text-sm">Sign In</button>
        </form>
        <p className="text-center text-sm text-gray-600 mt-4">
          Don't have an account? <Link to="/signup" className="font-medium text-blue-600 hover:underline">Sign Up</Link>
        </p>
      </div>
    </div>
  );
};

const SignUpPage = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    username: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const { addUser, isUsernameTaken } = useUserStore();
  const history = useHistory();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (isUsernameTaken(formData.username)) {
      setError('This username is already taken. Please choose another.');
      return;
    }

    addUser(formData);
    history.push('/login');
  };

  return (
    <>
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-md">
          <h2 className="text-2xl font-bold text-center text-gray-700">Create an Account</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-bold text-gray-600 block">First Name</label>
              <input type="text" name="firstName" onChange={handleChange} className="w-full p-2 border border-gray-300 rounded mt-1" required />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block">Last Name</label>
              <input type="text" name="lastName" onChange={handleChange} className="w-full p-2 border border-gray-300 rounded mt-1" required />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block">Username</label>
              <input type="text" name="username" onChange={handleChange} className="w-full p-2 border border-gray-300 rounded mt-1" required />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block">Email</label>
              <input type="email" name="email" onChange={handleChange} className="w-full p-2 border border-gray-300 rounded mt-1" required />
            </div>
            <div>
              <label className="text-sm font-bold text-gray-600 block">Password</label>
              <input type="password" name="password" onChange={handleChange} className="w-full p-2 border border-gray-300 rounded mt-1" required />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <button type="submit" className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-md text-white text-sm">Sign Up</button>
          </form>
          <p className="text-center text-sm text-gray-600 mt-4">
            Already have an account? <Link to="/login" className="font-medium text-blue-600 hover:underline">Sign In</Link>
          </p>
        </div>
      </div>
    </>
  );
};

const CartPage = () => {
  const { cart, removeFromCart, updateQuantity, clearCart } = useCartStore();
  const history = useHistory();
  const total = cart.reduce((acc, item) => acc + (item.price * (item.quantity || 1)), 0);

  return (
    <div className="container mx-auto px-6 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Your Cart</h1>
      {cart.length === 0 ? (
        <div className="text-center py-20">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <h2 className="mt-4 text-xl font-semibold text-gray-700">Your cart is empty</h2>
          <p className="mt-2 text-gray-500">Looks like you haven't added anything to your cart yet.</p>
          <button onClick={() => history.push('/')} className="mt-6 py-2 px-5 bg-blue-600 text-white rounded-md hover:bg-blue-700">Continue Shopping</button>
        </div>
      ) : (
        <div className="lg:flex lg:items-start">
          <div className="lg:w-3/4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-xl font-semibold text-gray-700">{cart.length} item(s) in your cart</h2>
              <button onClick={() => clearCart()} className="text-sm font-semibold text-red-500 hover:text-red-700">Clear Cart</button>
            </div>
            {cart.map(item => (
              <div key={item.id} className="flex items-center justify-between mb-4 p-4 bg-white rounded-lg shadow">
                <img src={item.thumbnail} alt={item.title} className="w-20 h-20 object-cover rounded" />
                <div className="flex-1 mx-4">
                  <h3 className="font-semibold">{item.title}</h3>
                  <p className="text-gray-600">${item.price.toFixed(2)}</p>
                </div>
                <div className="flex items-center">
                  <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="px-3 py-1 bg-gray-200 rounded-l">-</button>
                  <span className="px-4 py-1 bg-gray-100">{item.quantity}</span>
                  <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="px-3 py-1 bg-gray-200 rounded-r">+</button>
                </div>
                <p className="font-semibold mx-4 w-20 text-right">${(item.price * item.quantity).toFixed(2)}</p>
                <button onClick={() => removeFromCart(item.id)} className="text-red-500 hover:text-red-700 font-semibold">Remove</button>
              </div>
            ))}
          </div>
          <div className="lg:w-1/4 lg:ml-8 mt-8 lg:mt-0 sticky top-24">
            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-xl font-bold mb-4">Summary</h2>
              <div className="flex justify-between mb-2">
                <span>Subtotal</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between mb-4 text-gray-600">
                <span>Shipping</span>
                <span>FREE</span>
              </div>
              <div className="flex justify-between font-bold text-lg border-t pt-4">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <button onClick={() => history.push('/order')} className="mt-6 w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-md text-white">Proceed to Checkout</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


const WishlistPage = () => {
  const { wishlist, toggleWishlist } = useWishlistStore();
  const { addToCart } = useCartStore();

  const handleMoveToCart = (product) => {
    addToCart(product);
    toggleWishlist(product);
  }

  return (
    <div className="container mx-auto px-6 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Your Wishlist</h1>
      {wishlist.length === 0 ? (
        <p>Your wishlist is empty.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {wishlist.map(product => (
            <div key={product.id} className="bg-white rounded-lg shadow-md overflow-hidden">
              <img className="h-56 w-full object-cover" src={product.thumbnail} alt={product.title} />
              <div className="p-4">
                <h3 className="text-lg font-semibold h-14">{product.title}</h3>
                <p className="text-gray-600 mt-2">${product.price.toFixed(2)}</p>
                <div className="mt-4 flex flex-col space-y-2">
                  <button onClick={() => handleMoveToCart(product)} className="w-full px-4 py-2 bg-blue-500 text-white text-sm rounded-md hover:bg-blue-600">Move to Cart</button>
                  <button onClick={() => toggleWishlist(product)} className="w-full px-4 py-2 bg-gray-200 text-gray-800 text-sm rounded-md hover:bg-gray-300">Remove</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};


const OrderPage = () => {
  const { cart, clearCart } = useCartStore();
  const { placeOrder } = useOrderStore();
  const history = useHistory();
  const [showToast, setShowToast] = useState(false);
  const total = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);

  const handleConfirmOrder = () => {
    placeOrder(cart, total);
    clearCart();
    setShowToast(true);
    setTimeout(() => {
      history.push('/orders');
    }, 3000); // Redirect after toast is shown
  };

  useEffect(() => {
    // Redirect if the user lands on this page with an empty cart
    if (cart.length === 0 && !showToast) {
      history.push('/');
    }
  }, [cart, showToast, history]);

  if (cart.length === 0 && !showToast) {
    // Render nothing while redirecting
    return null;
  }

  return (
    <>
      <Toast message="Order placed successfully!" show={showToast} onClose={() => setShowToast(false)} />

      <div className="container mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-6">Confirm Your Order</h1>
        <div className="w-full max-w-2xl mx-auto">
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-bold mb-4">Order Summary</h2>
            {cart.map(item => (
              <div key={item.id} className="flex justify-between items-center mb-2 text-sm">
                <span>{item.title} x {item.quantity}</span>
                <span>${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
            <div className="flex justify-between font-bold text-lg border-t pt-4 mt-4">
              <span>Total</span>
              <span>${total.toFixed(2)}</span>
            </div>
            <button onClick={handleConfirmOrder} className="mt-6 w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 rounded-md text-white">Place Order</button>
          </div>
        </div>
      </div>
    </>
  );
};

const OrdersHistoryPage = () => {
  const { orders } = useOrderStore();

  return (
    <div className="container mx-auto px-6 py-8">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">My Orders</h1>
      {orders.length === 0 ? (
        <p>You have no past orders.</p>
      ) : (
        <div className="space-y-6">
          {orders.slice().reverse().map(order => (
            <div key={order.id} className="bg-white p-6 rounded-lg shadow">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h2 className="text-lg font-bold">Order #{order.id.slice(-6)}</h2>
                  <p className="text-sm text-gray-500">Date: {order.date}</p>
                </div>
                <p className="text-lg font-bold">${order.total.toFixed(2)}</p>
              </div>
              <div>
                {order.items.map(item => (
                  <div key={item.id} className="flex items-center space-x-4 py-2 border-b last:border-b-0">
                    <img src={item.thumbnail} alt={item.title} className="w-12 h-12 object-cover rounded" />
                    <div className="flex-grow">
                      <p className="font-semibold">{item.title}</p>
                      <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
                    </div>
                    <p className="text-sm">${(item.price * item.quantity).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const NotFoundPage = () => (
  <div className="text-center p-20">
    <h1 className="text-4xl font-bold">404 - Not Found</h1>
    <p className="mt-4">The page you are looking for does not exist.</p>
    <Link to="/" className="mt-6 inline-block px-6 py-2 bg-blue-500 text-white rounded-md">Go to Homepage</Link>
  </div>
);


// ---------------- MAIN APP COMPONENT ---------------- //

function App() {
  return (
    <RouterProvider>
      <AppContent />
    </RouterProvider>
  );
}

// We create a new component here to be able to use the router's context (history and location)
const AppContent = () => {
  const { token } = useAuthStore();
  const history = useHistory();
  const location = useLocation();

  useEffect(() => {
    // If there's no token and the user is not trying to access login or signup,
    // redirect them to the login page.
    if (!token && location.pathname !== '/login' && location.pathname !== '/signup') {
      history.push('/login');
    }
  }, [token, location.pathname, history]);

  return (
    <div className="bg-gray-50 min-h-screen">
      <Navbar />
      <main>
        <Switch>
          <Route path="/" exact component={() => <ProtectedRoute component={HomePage} />} />
          <Route path="/login" component={LoginPage} />
          <Route path="/signup" component={SignUpPage} />
          <Route path="/cart" component={() => <ProtectedRoute component={CartPage} />} />
          <Route path="/wishlist" component={() => <ProtectedRoute component={WishlistPage} />} />
          <Route path="/order" component={() => <ProtectedRoute component={OrderPage} />} />
          <Route path="/orders" component={() => <ProtectedRoute component={OrdersHistoryPage} />} />
          <Route path="" component={NotFoundPage} />
        </Switch>
      </main>
    </div>
  );
}

export default App;

