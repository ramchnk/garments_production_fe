import React from 'react'
import { Layout, Typography, Space, Avatar, Dropdown, Button } from 'antd'
import { UserOutlined, LogoutOutlined, SettingOutlined } from '@ant-design/icons'

const { Header: AntHeader } = Layout
const { Title } = Typography

const Header = () => {
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Profile',
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Settings',
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Logout',
    },
  ]

  const handleUserMenuClick = ({ key }) => {
    switch (key) {
      case 'logout':
        // Handle logout
        localStorage.removeItem('authToken')
        window.location.reload()
        break
      default:
        break
    }
  }

  return (
    <AntHeader className="ant-layout-header">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <Title level={4} style={{ margin: 0, color: 'white' }}>
          Master Data Management
        </Title>
        <Space>
          <Dropdown
            menu={{
              items: userMenuItems,
              onClick: handleUserMenuClick,
            }}
            placement="bottomRight"
          >
            <Button type="text" style={{ color: 'white', height: 'auto' }}>
              <Space>
                <Avatar size="small" icon={<UserOutlined />} />
                Admin User
              </Space>
            </Button>
          </Dropdown>
        </Space>
      </div>
    </AntHeader>
  )
}

export default Header
