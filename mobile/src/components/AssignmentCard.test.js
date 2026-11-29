import {render,screen} from '@testing-library/react-native';
import AssignmentCard from './AssignmentCard';
test('assignment displays the actual biker, status and agreed fare',async()=>{
  await render(<AssignmentCard assignment={{status:'assigned',biker_name:'Test Biker',motorcycle_model:'Honda',agreed_fare:150,pickup_label:'Gate',destination_label:'Library'}} />);
  expect(screen.getByText('Test Biker')).toBeVisible();expect(screen.getByText('Agreed fare: BDT 150.00')).toBeVisible();expect(screen.getByText('Assigned')).toBeVisible();
});
