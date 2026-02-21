import { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Pencil, Trash2, Plus, FileUp, Upload, AlertTriangle, TrendingUp, Package } from "lucide-react";
import * as XLSX from 'xlsx';
import { apiUrl } from "@/url";
import Sidebar from "@/components/Sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "1",
    name: "iPhone 13",
    brand: "Apple",
    model: "iPhone 13",
    price: 799,
    stock: 15,
    description: "A15 Bionic chip, Super Retina XDR display",
    dealerid: 4
  }
];

interface Product {
  id: string;
  name: string;
  brand: string;
  model: string;
  price: number;
  stock: number;
  description: string;
  dealerid: number;
  created_at?: string;
  image?: string | null;
}

type ProductFormData = {
  name: string;
  brand: string;
  model: string;
  price: string;
  stock: string;
  description: string;
  image: File | null;
  imagePreview: string | null;
};

const emptyFormData: ProductFormData = {
  name: "",
  brand: "",
  model: "",
  price: "",
  stock: "",
  description: "",
  image: null,
  imagePreview: null,
};

const LOW_STOCK_THRESHOLD = 10;

const ManageProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isBulkUpdateDialogOpen, setIsBulkUpdateDialogOpen] = useState(false);
  const [currentProduct, setCurrentProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<ProductFormData>(emptyFormData);
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [entriesPerPage, setEntriesPerPage] = useState("10");
  const [sortOrder, setSortProduct] = useState<"asc" | "desc">("desc");
  const [filterType, setFilterType] = useState<"all" | "low_stock" | "out_of_stock">("all");
  
  // Bulk update state
  const [bulkUpdateType, setBulkUpdateType] = useState<"price" | "stock">("price");
  const [bulkUpdateValue, setBulkUpdateValue] = useState("");
  const [bulkUpdateMode, setBulkUpdateMode] = useState<"set" | "increase" | "decrease">("set");
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/");
    } else if (user?.role !== "dealer") {
      navigate("/home");
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `${apiUrl}/products?dealerid=${user?.id}`, 
          {
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
  
        const data = await response.json();
  
        const normalizedData: Product[] = (data.products || data).map((item: any) => ({
          id: String(item.id),
          name: item.name,
          brand: item.brand,
          model: item.model,
          price: parseFloat(item.price),
          stock: Number(item.stock),
          description: item.description || "",
          dealerid: Number(item.dealerid),
          created_at: item.created_at,
          image: item.image,
        }));
  
        setProducts(normalizedData);
      } catch (error) {
        console.error("Failed to fetch products:", error);
        setProducts(SAMPLE_PRODUCTS);
      }
    };
  
    if (user?.id) fetchProducts();
  }, [user?.id]);
  
  // Statistics
  const stats = useMemo(() => {
    const totalProducts = products.length;
    const totalValue = products.reduce((sum, p) => sum + (p.price * p.stock), 0);
    const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD).length;
    const outOfStockCount = products.filter(p => p.stock === 0).length;
    
    return {
      totalProducts,
      totalValue,
      lowStockCount,
      outOfStockCount,
    };
  }, [products]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleAddProduct = () => {
    setIsEditing(false);
    setFormData(emptyFormData);
    setIsDialogOpen(true);
  };

  const handleEditProduct = (product: Product) => {
    setIsEditing(true);
    setCurrentProduct(product);
    setFormData({
      name: product.name,
      brand: product.brand,
      model: product.model,
      price: product.price.toString(),
      stock: product.stock.toString(),
      description: product.description || "",
      image: null,
      imagePreview: product.image 
        ? `${apiUrl}/backend/public/${product.image}`
        : null,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteProduct = (product: Product) => {
    setCurrentProduct(product);
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteProduct = async () => {
    if (currentProduct) {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch(
          `${apiUrl}/products/${currentProduct.id}`,
          {
            method: "DELETE",
            headers: {
              "Authorization": `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
  
        const result = await response.json();

        if (!response.ok || (!result.success && !result.id)) {
          throw new Error(result.error || result.message || "Something went wrong");
        }
  
        const updatedProducts = products.filter((p) => p.id !== currentProduct.id);
        setProducts(updatedProducts);
        toast.success("Product deleted successfully");
      } catch (error) {
        console.error("Delete error:", error);
        toast.error("An error occurred while deleting the product.");
      } finally {
        setIsDeleteDialogOpen(false);
      }
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const { name, brand, model, price, stock, description, image } = formData;

    if (!name || !brand || !model || !price || !stock) {
      toast.error("Please fill all required fields");
      return;
    }

    const priceNum = parseFloat(price);
    const stockNum = parseInt(stock, 10);

    if (isNaN(priceNum) || priceNum <= 0) {
      toast.error("Price must be a positive number");
      return;
    }

    if (isNaN(stockNum) || stockNum < 0) {
      toast.error("Stock must be a non-negative integer");
      return;
    }

    const form = new FormData();
    form.append("name", name);
    form.append("brand", brand);
    form.append("model", model);
    form.append("price", price);
    form.append("stock", stock);
    form.append("description", description);
    form.append("dealerid", String(user?.id));

    if (image) {
      form.append("image", image);
    }

    try {
      const token = localStorage.getItem("token");
      let response;

      if (isEditing && currentProduct) {
        response = await fetch(`${apiUrl}/products/update/${currentProduct.id}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      } else {
        response = await fetch(`${apiUrl}/products`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      }

      const result = await response.json();

      if (!response.ok || (!result.success && !result.id)) {
        throw new Error(result.error || "Failed to save product");
      }

      toast.success(isEditing ? "Product updated successfully" : "Product added successfully");
      setIsDialogOpen(false);
      window.location.reload();
    } catch (error) {
      toast.error("An error occurred while saving the product.");
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file) {
      setFormData({
        ...formData,
        image: file,
        imagePreview: URL.createObjectURL(file),
      });
    }
  };

  const handleImportClick = () => {
    setIsImportDialogOpen(true);
  };

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = event.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<any>(worksheet);

        if (!user?.id) {
          toast.error("Missing dealer ID. Please log in again.");
          return;
        }

        const importedProducts: Product[] = json.map((row: any, index: number) => {
          if (!row.name || !row.brand || !row.model || !row.price || row.stock === undefined) {
            throw new Error(`Row ${index + 1} is missing required fields`);
          }

          return {
            id: row.id ? String(row.id) : undefined,
            name: row.name,
            brand: row.brand,
            model: row.model,
            price: Number(row.price),
            stock: Number(row.stock),
            description: row.description || '',
            dealerid: Number(user.id),
          };
        });

        const response = await fetch(`${apiUrl}/products/import`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ products: importedProducts }),
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Failed to import products");
        }

        setProducts(prev => [...prev, ...result.insertedProducts]);
        toast.success(`Successfully imported ${result.insertedProducts.length} products`);
        setIsImportDialogOpen(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      } catch (error: any) {
        toast.error(`Import failed: ${error.message}`);
      }
    };

    reader.onerror = () => {
      toast.error('Failed to read the file');
    };

    reader.readAsBinaryString(file);
  };

  const handleExport = (type: "xlsx" | "csv") => {
    const data = products.map((p) => ({
      "Product ID": p.id,
      "Name": p.name,
      "Brand": p.brand,
      "Model": p.model,
      "Price (₹)": p.price.toFixed(2),
      "Stock": p.stock,
      "Description": p.description || "-",
      "Created At": p.created_at
        ? new Date(p.created_at).toLocaleDateString()
        : "-",
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, `products.${type}`);
  };

  const downloadSampleTemplate = () => {
    const worksheet = XLSX.utils.json_to_sheet([{
      name: 'Sample Phone',
      brand: 'Sample Brand',
      model: 'Sample Model',
      price: '999',
      stock: '10',
      description: 'Sample description',
    }]);
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Products');
    XLSX.writeFile(workbook, 'product_import_template.xlsx');
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProducts(prev => 
      prev.includes(productId) 
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const selectAllProducts = () => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedProducts.length === 0) {
      toast.error("Please select products to update");
      return;
    }

    if (!bulkUpdateValue) {
      toast.error("Please enter a value");
      return;
    }

    const value = parseFloat(bulkUpdateValue);
    if (isNaN(value)) {
      toast.error("Please enter a valid number");
      return;
    }

    try {
      const token = localStorage.getItem("token");
      
      // Update each selected product
      const updates = selectedProducts.map(async (productId) => {
        const product = products.find(p => p.id === productId);
        if (!product) return null;

        let newValue: number;
        if (bulkUpdateType === "price") {
          switch (bulkUpdateMode) {
            case "set": newValue = value; break;
            case "increase": newValue = product.price + value; break;
            case "decrease": newValue = Math.max(0, product.price - value); break;
          }
        } else {
          switch (bulkUpdateMode) {
            case "set": newValue = Math.floor(value); break;
            case "increase": newValue = product.stock + Math.floor(value); break;
            case "decrease": newValue = Math.max(0, product.stock - Math.floor(value)); break;
          }
        }

        const form = new FormData();
        form.append("name", product.name);
        form.append("brand", product.brand);
        form.append("model", product.model);
        form.append(bulkUpdateType, String(newValue));
        form.append(bulkUpdateType === "price" ? "stock" : "price", 
          String(bulkUpdateType === "price" ? product.stock : product.price));
        form.append("description", product.description || "");
        form.append("dealerid", String(user?.id));

        return fetch(`${apiUrl}/products/update/${productId}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        });
      });

      await Promise.all(updates);
      toast.success(`Updated ${selectedProducts.length} products successfully`);
      setIsBulkUpdateDialogOpen(false);
      setSelectedProducts([]);
      setBulkUpdateValue("");
      window.location.reload();
    } catch (error) {
      toast.error("Failed to update products");
    }
  };

  // Filter products
  const filteredProducts = useMemo(() => {
    let filtered = products;

    // Apply search filter
    if (searchQuery) {
      const searchTerm = searchQuery.toLowerCase();
      filtered = filtered.filter(product =>
        product.name.toLowerCase().includes(searchTerm) ||
        product.brand.toLowerCase().includes(searchTerm) ||
        product.model.toLowerCase().includes(searchTerm) ||
        product.description?.toLowerCase().includes(searchTerm)
      );
    }

    // Apply stock filter
    switch (filterType) {
      case "low_stock":
        filtered = filtered.filter(p => p.stock > 0 && p.stock <= LOW_STOCK_THRESHOLD);
        break;
      case "out_of_stock":
        filtered = filtered.filter(p => p.stock === 0);
        break;
    }

    return filtered;
  }, [products, searchQuery, filterType]);

  const totalPages = Math.ceil(filteredProducts.length / limit);
  const paginatedProducts = filteredProducts.slice((page - 1) * limit, page * limit);

  const formatCurrency = (value: number) => {
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
    return `₹${value.toLocaleString("en-IN")}`;
  };

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <div className="w-64 fixed top-0 left-0 h-full z-10">
        <Sidebar />
      </div>

      <div className="flex-1 ml-64 flex flex-col">
        <Navbar />
        <div className="flex-1 overflow-y-auto">
          <div className="container mx-auto px-4 py-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Manage Products</h1>
                <p className="text-gray-600 mt-1">Add, edit, or delete products</p>
              </div>

              <div className="flex flex-wrap gap-2 mt-4 sm:mt-0">
                <Button
                  onClick={handleImportClick}
                  variant="outline"
                  className="border-royal text-royal hover:bg-royal/10"
                >
                  <FileUp size={18} className="mr-2" />
                  Import Excel
                </Button>
                <Button
                  onClick={handleAddProduct}
                  className="bg-royal hover:bg-royal-dark"
                >
                  <Plus size={18} className="mr-2" />
                  Add Product
                </Button>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Total Products
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">{stats.totalProducts}</div>
                  <p className="text-xs text-gray-500">In catalog</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">
                    Inventory Value
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {formatCurrency(stats.totalValue)}
                  </div>
                  <p className="text-xs text-gray-500">Total stock value</p>
                </CardContent>
              </Card>

              <Card 
                className={`cursor-pointer transition-all ${filterType === "low_stock" ? "ring-2 ring-yellow-500" : ""} ${stats.lowStockCount > 0 ? "border-yellow-400 border-2" : ""}`}
                onClick={() => setFilterType(filterType === "low_stock" ? "all" : "low_stock")}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-yellow-600 flex items-center gap-2">
                    <AlertTriangle size={16} />
                    Low Stock Alert
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">{stats.lowStockCount}</div>
                  <p className="text-xs text-gray-500">Below {LOW_STOCK_THRESHOLD} units</p>
                </CardContent>
              </Card>

              <Card 
                className={`cursor-pointer transition-all ${filterType === "out_of_stock" ? "ring-2 ring-red-500" : ""} ${stats.outOfStockCount > 0 ? "border-red-400 border-2" : ""}`}
                onClick={() => setFilterType(filterType === "out_of_stock" ? "all" : "out_of_stock")}
              >
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-red-600 flex items-center gap-2">
                    <Package size={16} />
                    Out of Stock
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">{stats.outOfStockCount}</div>
                  <p className="text-xs text-gray-500">Needs restocking</p>
                </CardContent>
              </Card>
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <Input
                type="text"
                placeholder="Search products..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full sm:w-1/3"
              />
              <div className="flex gap-2">
                <Select value={filterType} onValueChange={(v) => setFilterType(v as any)}>
                  <SelectTrigger className="w-[150px]">
                    <SelectValue placeholder="Filter" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Products</SelectItem>
                    <SelectItem value="low_stock">Low Stock</SelectItem>
                    <SelectItem value="out_of_stock">Out of Stock</SelectItem>
                  </SelectContent>
                </Select>
                {selectedProducts.length > 0 && (
                  <Button 
                    variant="outline" 
                    onClick={() => setIsBulkUpdateDialogOpen(true)}
                    className="text-blue-600 border-blue-600"
                  >
                    <TrendingUp size={16} className="mr-2" />
                    Bulk Update ({selectedProducts.length})
                  </Button>
                )}
              </div>
            </div>

            {/* Products Table */}
            <Card>
              <CardContent className="p-0">
                <div className="p-4 border-b flex justify-between items-center flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Show</span>
                    <Select
                      value={entriesPerPage}
                      onValueChange={(value) => {
                        setEntriesPerPage(value);
                        setPage(1);
                        if (value === "all") setLimit(filteredProducts.length);
                        else setLimit(Number(value));
                      }}
                    >
                      <SelectTrigger className="w-[100px]">
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="10">10</SelectItem>
                        <SelectItem value="25">25</SelectItem>
                        <SelectItem value="50">50</SelectItem>
                        <SelectItem value="100">100</SelectItem>
                        <SelectItem value="all">All</SelectItem>
                      </SelectContent>
                    </Select>
                    <span className="text-sm text-gray-600">entries</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSortProduct(sortOrder === "asc" ? "desc" : "asc")}
                    >
                      <ArrowUpDown className="w-4 h-4 mr-1" />
                      Sort {sortOrder === "asc" ? "↑" : "↓"}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleExport("csv")}>
                      <Download className="w-4 h-4 mr-1" /> CSV
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleExport("xlsx")}>
                      <Download className="w-4 h-4 mr-1" /> Excel
                    </Button>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <input
                          type="checkbox"
                          checked={selectedProducts.length === filteredProducts.length && filteredProducts.length > 0}
                          onChange={selectAllProducts}
                          className="rounded"
                        />
                      </TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Brand</TableHead>
                      <TableHead>Model</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedProducts.length > 0 ? (
                      paginatedProducts.map((product) => (
                        <TableRow 
                          key={product.id}
                          className={product.stock === 0 ? "bg-red-50" : product.stock <= LOW_STOCK_THRESHOLD ? "bg-yellow-50" : ""}
                        >
                          <TableCell>
                            <input
                              type="checkbox"
                              checked={selectedProducts.includes(product.id)}
                              onChange={() => toggleProductSelection(product.id)}
                              className="rounded"
                            />
                          </TableCell>
                          <TableCell className="font-medium">{product.name}</TableCell>
                          <TableCell>{product.brand}</TableCell>
                          <TableCell>{product.model}</TableCell>
                          <TableCell>₹{product.price.toFixed(2)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span>{product.stock}</span>
                              {product.stock === 0 && (
                                <Badge variant="destructive" className="text-xs">Out</Badge>
                              )}
                              {product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD && (
                                <Badge className="bg-yellow-500 text-xs">Low</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex space-x-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditProduct(product)}
                              >
                                <Pencil size={16} />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteProduct(product)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <Trash2 size={16} />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8">
                          <Package className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                          <p className="text-gray-500">No products found</p>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>

                {/* Pagination */}
                <div className="p-4 border-t flex justify-between items-center text-sm text-gray-600 flex-wrap gap-2">
                  <div>
                    Showing {filteredProducts.length > 0 ? (page - 1) * limit + 1 : 0} to{" "}
                    {Math.min(page * limit, filteredProducts.length)} of {filteredProducts.length} entries
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page === 1}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </Button>
                    <span className="font-semibold">{page} / {totalPages || 1}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() => setPage(page + 1)}
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Hidden file input */}
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
            />

            {/* Add/Edit Product Dialog */}
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>{isEditing ? "Edit Product" : "Add New Product"}</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleFormSubmit}>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="name" className="text-right">Name*</Label>
                      <Input
                        id="name"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        className="col-span-3"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="brand" className="text-right">Brand*</Label>
                      <Input
                        id="brand"
                        name="brand"
                        value={formData.brand}
                        onChange={handleInputChange}
                        className="col-span-3"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="model" className="text-right">Model*</Label>
                      <Input
                        id="model"
                        name="model"
                        value={formData.model}
                        onChange={handleInputChange}
                        className="col-span-3"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="price" className="text-right">Price*</Label>
                      <Input
                        id="price"
                        name="price"
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={formData.price}
                        onChange={handleInputChange}
                        className="col-span-3"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="stock" className="text-right">Stock*</Label>
                      <Input
                        id="stock"
                        name="stock"
                        type="number"
                        min="0"
                        step="1"
                        value={formData.stock}
                        onChange={handleInputChange}
                        className="col-span-3"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="description" className="text-right">Description</Label>
                      <Input
                        id="description"
                        name="description"
                        value={formData.description}
                        onChange={handleInputChange}
                        className="col-span-3"
                      />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                      <Label htmlFor="image" className="text-right">Image</Label>
                      <Input
                        id="image"
                        name="image"
                        type="file"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="col-span-3"
                      />
                    </div>

                    {formData.imagePreview && (
                      <div className="grid grid-cols-4 items-center gap-4">
                        <div></div>
                        <img
                          src={formData.imagePreview}
                          alt="Preview"
                          className="col-span-3 h-24 w-24 object-cover rounded-md border"
                        />
                      </div>
                    )}
                  </div>

                  <DialogFooter>
                    <Button type="submit" className="bg-royal hover:bg-royal-dark">
                      {isEditing ? "Update Product" : "Add Product"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            {/* Import Excel Dialog */}
            <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Import Products from Excel</DialogTitle>
                </DialogHeader>
                <div className="py-6 flex flex-col items-center justify-center gap-4">
                  <div 
                    className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center w-full cursor-pointer hover:border-royal transition-colors" 
                    onClick={handleFileSelect}
                  >
                    <Upload size={36} className="mx-auto text-gray-400 mb-2" />
                    <p className="text-sm text-gray-600 mb-1">Click to select an Excel file</p>
                    <p className="text-xs text-gray-400">Supports .xlsx and .xls formats</p>
                  </div>
                  <Button variant="outline" onClick={downloadSampleTemplate} className="mt-2">
                    <FileUp size={18} className="mr-2" />
                    Download Sample Template
                  </Button>
                  <p className="text-sm text-gray-500 text-center">
                    <strong>Note:</strong> Required columns: name, brand, model, price, stock. Optional: description.
                  </p>
                </div>
              </DialogContent>
            </Dialog>

            {/* Bulk Update Dialog */}
            <Dialog open={isBulkUpdateDialogOpen} onOpenChange={setIsBulkUpdateDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Bulk Update Products</DialogTitle>
                </DialogHeader>
                <div className="py-4 space-y-4">
                  <p className="text-sm text-gray-600">
                    Update {selectedProducts.length} selected product(s)
                  </p>
                  
                  <div className="space-y-2">
                    <Label>Update Type</Label>
                    <Select value={bulkUpdateType} onValueChange={(v) => setBulkUpdateType(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="price">Price</SelectItem>
                        <SelectItem value="stock">Stock</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Update Mode</Label>
                    <Select value={bulkUpdateMode} onValueChange={(v) => setBulkUpdateMode(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="set">Set to value</SelectItem>
                        <SelectItem value="increase">Increase by</SelectItem>
                        <SelectItem value="decrease">Decrease by</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Value</Label>
                    <Input
                      type="number"
                      placeholder={bulkUpdateType === "price" ? "Enter price" : "Enter quantity"}
                      value={bulkUpdateValue}
                      onChange={(e) => setBulkUpdateValue(e.target.value)}
                      min="0"
                      step={bulkUpdateType === "price" ? "0.01" : "1"}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsBulkUpdateDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleBulkUpdate} className="bg-royal hover:bg-royal-dark">
                    Update Products
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Delete Product</DialogTitle>
                </DialogHeader>
                <div className="py-4">
                  <p>Are you sure you want to delete <strong>{currentProduct?.name}</strong>?</p>
                  <p className="text-sm text-muted-foreground mt-2">
                    This action cannot be undone.
                  </p>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={confirmDeleteProduct}
                    className="bg-red-500 hover:bg-red-700 text-white"
                  >
                    Delete
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ManageProducts;
