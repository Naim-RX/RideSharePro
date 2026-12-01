import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import CustomerHomeScreen from '../screens/customer/CustomerHomeScreen';
import CustomerHistoryScreen from '../screens/customer/CustomerHistoryScreen';
import AccountScreen from '../screens/account/AccountScreen';
import { tabOptions } from './tabOptions';
const Tab = createBottomTabNavigator();
function Profile({navigation}) { return <AccountScreen role="customer" navigation={navigation} />; }
export default function CustomerNavigator() {
  return <Tab.Navigator screenOptions={tabOptions}>
    <Tab.Screen name="Home" component={CustomerHomeScreen} /><Tab.Screen name="History" component={CustomerHistoryScreen} /><Tab.Screen name="Profile" component={Profile} />
  </Tab.Navigator>;
}
