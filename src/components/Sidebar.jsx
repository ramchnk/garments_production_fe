import React, { useState } from 'react'
import { Layout, Menu } from 'antd'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  DashboardOutlined,
  AppstoreOutlined,
  TagsOutlined,
  BgColorsOutlined,
  ColumnHeightOutlined,
  TeamOutlined,
  UploadOutlined,
  ScissorOutlined,
  ToolOutlined,
  DollarOutlined,
} from '@ant-design/icons'

const { Sider } = Layout

const Sidebar = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [collapsed, setCollapsed] = useState(false)

  const menuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: 'Dashboard',
    },
    {
      key: 'master-data',
      icon: <AppstoreOutlined />,
      label: 'Master Data',
      children: [
        {
          key: '/master-data/product-details',
          icon: <AppstoreOutlined />,
          label: 'Product Details',
        },
        {
          key: '/master-data/suppliers',
          icon: <TeamOutlined />,
          label: 'Suppliers',
        },
        {
          key: '/master-data/monthly-bills',
          icon: <DollarOutlined />,
          label: 'Monthly Bills',
        },
      ],
    },
    {
      key: 'cutting',
      icon: <ScissorOutlined />,
      label: 'Cutting Program',
      children: [
        {
          key: '/cutting/plans',
          label: 'Cutting Plans',
        },
        {
          key: '/cutting/actual',
          label: 'Cutting Actual',
        },
      ],
    },
    {
      key: 'manage-dc',
      icon: <ToolOutlined />,
      label: 'Manage DC',
      children: [
        {
          key: '/manage-dc/outbound',
          label: 'Outbound DC',
        },
        {
          key: '/manage-dc/inbound',
          label: 'Inbound DC',
        },
      ],
    },
    {
      key: 'payments',
      icon: <DollarOutlined />,
      label: 'Payments',
      children: [
        {
          key: '/payments/list',
          label: 'Payment List',
        },
        {
          key: '/payments/reports',
          label: 'Reports',
        },
      ],
    },
  ]

  const handleMenuClick = ({ key }) => {
    if (key.startsWith('/')) {
      navigate(key)
    }
  }

  const getSelectedKeys = () => {
    return [location.pathname]
  }

  const getOpenKeys = () => {
    const path = location.pathname
    if (path.startsWith('/master-data')) return ['master-data']
    if (path.startsWith('/cutting')) return ['cutting']
    if (path.startsWith('/stitching')) return ['stitching']
    if (path.startsWith('/payments')) return ['payments']
    return []
  }

  return (
    <Sider
      collapsible
      collapsed={collapsed}
      onCollapse={setCollapsed}
      theme="dark"
      width={250}
    >
      <div className="logo">
        {collapsed ? 'AMS' : 'Apparel Manufacturing'}
      </div>
      <Menu
        theme="dark"
        mode="inline"
        selectedKeys={getSelectedKeys()}
        defaultOpenKeys={getOpenKeys()}
        items={menuItems}
        onClick={handleMenuClick}
      />
    </Sider>
  )
}

export default Sidebar
