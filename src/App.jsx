import React, { useState, useEffect } from 'react';
import { Home, Package, DollarSign, Plus, Minus, Loader } from 'lucide-react';
import { supabase } from './supabaseClient'; // Ensure this matches your file path

const LeanERP = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  
  // Live Database State
  const [inventory, setInventory] = useState([]);
  const [expenses, setExpenses] = useState([]);

  // Fetch data on initial load
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    
    // Fetch Inventory
    const { data: invData, error: invError } = await supabase
      .from('inventory')
      .select('*')
      .order('item_name');
    
    if (invData) setInventory(invData);
    if (invError) console.error("Error fetching inventory:", invError);

    // Fetch Expenses
    const { data: expData, error: expError } = await supabase
      .from('expenses')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (expData) setExpenses(expData);
    if (expError) console.error("Error fetching expenses:", expError);

    setLoading(false);
  };

  // Live Update Inventory Stock
  const adjustStock = async (id, currentQty, amount) => {
    const newQty = Math.max(0, currentQty + amount); // Prevent negative stock
    
    // 1. Optimistic UI update (feels instant to the user)
    setInventory(inventory.map(item => 
      item.id === id ? { ...item, quantity_on_hand: newQty } : item
    ));

    // 2. Database update
    const { error } = await supabase
      .from('inventory')
      .update({ quantity_on_hand: newQty })
      .eq('id', id);

    if (error) {
      console.error("Failed to update stock", error);
      fetchData(); // Revert UI if DB fails
    }
  };

  // Live Add Expense
  const logExpense = async () => {
    // Keeping this simple with browser prompts for the prototype
    const desc = window.prompt("What is this expense for? (e.g., Tools, Gas)");
    if (!desc) return;
    
    const amountStr = window.prompt("How much did it cost? (Numbers only)");
    const amount = parseFloat(amountStr);
    if (isNaN(amount) || amount <= 0) {
      alert("Please enter a valid amount.");
      return;
    }

    const newExpense = {
      description: desc,
      amount: amount,
      category: 'Misc' // Defaulting to Misc for speed
    };

    const { data, error } = await supabase
      .from('expenses')
      .insert([newExpense])
      .select();

    if (data) {
      setExpenses([data[0], ...expenses]); // Add new item to top of list
    }
    if (error) console.error("Error saving expense:", error);
  };

  // Calculate total money out for dashboard
  const totalExpenses = expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <Loader className="animate-spin text-blue-600" size={48} />
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto bg-gray-50 min-h-screen font-sans text-gray-900 pb-20">
      
      {/* Header */}
      <header className="bg-blue-700 text-white p-6 shadow-md">
        <h1 className="text-2xl font-bold">My Business</h1>
        <p className="text-blue-100 mt-1">Live Overview</p>
      </header>

      {/* Main Content Area */}
      <main className="p-4">
        
        {/* DASHBOARD TAB */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="text-lg text-gray-500 font-semibold mb-1">Total Money Out</h2>
              <p className="text-4xl font-bold text-gray-900">${totalExpenses.toFixed(2)}</p>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="text-lg text-gray-500 font-semibold mb-4">Quick Actions</h2>
              <button 
                onClick={logExpense}
                className="w-full bg-blue-600 text-white text-xl font-medium py-4 rounded-lg mb-4 shadow-sm hover:bg-blue-700 transition active:scale-95"
              >
                + Log an Expense
              </button>
            </div>

            {/* Low Stock Alerts */}
            <div className="bg-red-50 p-6 rounded-xl border border-red-100">
              <h2 className="text-lg text-red-800 font-bold mb-3">Needs Reordering</h2>
              {inventory.filter(i => i.quantity_on_hand <= i.reorder_threshold).length === 0 ? (
                <p className="text-green-700">All stock levels look good!</p>
              ) : (
                inventory.filter(i => i.quantity_on_hand <= i.reorder_threshold).map(item => (
                  <div key={item.id} className="flex justify-between items-center bg-white p-3 rounded shadow-sm mb-2">
                    <span className="font-medium text-gray-800">{item.item_name}</span>
                    <span className="text-red-600 font-bold bg-red-100 px-3 py-1 rounded-full">
                      Only {item.quantity_on_hand} left
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* INVENTORY TAB */}
        {activeTab === 'inventory' && (
          <div>
            <h2 className="text-2xl font-bold mb-6">Parts & Stock</h2>
            <div className="space-y-4">
              {inventory.length === 0 ? <p>No inventory items found.</p> : null}
              {inventory.map(item => (
                <div key={item.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg">{item.item_name}</h3>
                    <p className={`text-sm mt-1 ${item.quantity_on_hand <= item.reorder_threshold ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                      In Van/Shop: {item.quantity_on_hand}
                    </p>
                  </div>
                  <div className="flex space-x-3">
                    <button 
                      onClick={() => adjustStock(item.id, item.quantity_on_hand, -1)}
                      className="bg-gray-100 p-4 rounded-lg text-gray-700 hover:bg-gray-200 active:scale-95"
                    >
                      <Minus size={24} />
                    </button>
                    <button 
                      onClick={() => adjustStock(item.id, item.quantity_on_hand, 1)}
                      className="bg-gray-100 p-4 rounded-lg text-gray-700 hover:bg-gray-200 active:scale-95"
                    >
                      <Plus size={24} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EXPENSES TAB */}
        {activeTab === 'expenses' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold">Recent Expenses</h2>
              <button 
                onClick={logExpense}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium shadow-sm active:scale-95"
              >
                + New
              </button>
            </div>
            
            <div className="space-y-3">
              {expenses.length === 0 ? <p>No expenses logged yet.</p> : null}
              {expenses.map(exp => {
                // Format the Supabase timestamp nicely
                const dateObj = new Date(exp.created_at);
                const dateString = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;
                
                return (
                  <div key={exp.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 flex justify-between items-center">
                    <div>
                      <h3 className="font-bold text-lg">{exp.description}</h3>
                      <p className="text-gray-500 text-sm mt-1">{dateString} • {exp.category}</p>
                    </div>
                    <div className="text-xl font-bold text-gray-900">
                      ${Number(exp.amount).toFixed(2)}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 w-full max-w-md bg-white border-t border-gray-200 flex justify-around p-2 pb-6 shadow-lg">
        <button 
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center p-3 w-full rounded-xl ${activeTab === 'dashboard' ? 'text-blue-600 bg-blue-50' : 'text-gray-500'}`}
        >
          <Home size={28} />
          <span className="text-sm font-medium mt-1">Home</span>
        </button>
        <button 
          onClick={() => setActiveTab('inventory')}
          className={`flex flex-col items-center p-3 w-full rounded-xl ${activeTab === 'inventory' ? 'text-blue-600 bg-blue-50' : 'text-gray-500'}`}
        >
          <Package size={28} />
          <span className="text-sm font-medium mt-1">Stock</span>
        </button>
        <button 
          onClick={() => setActiveTab('expenses')}
          className={`flex flex-col items-center p-3 w-full rounded-xl ${activeTab === 'expenses' ? 'text-blue-600 bg-blue-50' : 'text-gray-500'}`}
        >
          <DollarSign size={28} />
          <span className="text-sm font-medium mt-1">Money Out</span>
        </button>
      </nav>
    </div>
  );
};

export default LeanERP;