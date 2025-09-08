import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { Layout } from 'antd'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import Dashboard from './pages/Dashboard'
import ProductDetails from './pages/ProductDetails'
import Suppliers from './pages/Suppliers'
import MonthlyBills from './pages/MonthlyBills'
import CuttingPlans from './pages/CuttingPlans'
import CuttingActual from './pages/CuttingActual'
import OutboundDC from './pages/OutboundDC'
import InboundDC from './pages/InboundDC'
import PaymentList from './pages/PaymentList'

const { Content } = Layout

function App() {
  return (
    <Layout>
      <Sidebar />
      <Layout>
        <Header />
        <Content className="ant-layout-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/master-data/product-details" element={<ProductDetails />} />
            <Route path="/master-data/suppliers" element={<Suppliers />} />
            <Route path="/master-data/monthly-bills" element={<MonthlyBills />} />
            <Route path="/cutting/plans" element={<CuttingPlans />} />
            <Route path="/cutting/actual" element={<CuttingActual />} />
            <Route path="/manage-dc/outbound" element={<OutboundDC />} />
            <Route path="/manage-dc/inbound" element={<InboundDC />} />
            <Route path="/payments/list" element={<PaymentList />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  )
}

export default App
