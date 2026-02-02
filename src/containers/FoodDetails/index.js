import {View, Image, ScrollView, FlatList, ActivityIndicator, TextInput} from 'react-native';
import React, {useEffect, useState} from 'react';
import styles from './styles';
import {
  Button,
  ButtonView,
  CustomHeaderNutrition,
  ModalCancel,
  NutritionGraph,
  SeperaterView,
  Text,
} from '../../components';
import {Colors, Fonts, Images, Metrics} from '../../theme';
import {useNavigation} from '@react-navigation/native';
import {useDispatch,useSelector} from 'react-redux';
import {
  deleteMyFoodItemByIdRequest,
  getAllFoodItemByIdRequest,
  getMyFoodItemByIdRequest,
  createMyFoodRequest,
} from '../../redux/slicers/nutritions';
import util from '../../util';


export default function FoodDetails({route}) {
  const {
    item,
    getFoodsForDailyNutrition,
    addFoodInList,
    addForm,
    isFromNutrition,
    selectedmeal,
  } = route.params || {};

  const [openDropDown, setOpenDropDown] = React.useState(false);
  const [openServingSizeUnitDropDown, setOpenServingSizeUnitDropDown] = React.useState(false);
  const [selectedMeal, setSelectedMeal] = React.useState(
    selectedmeal ? selectedmeal : 'Breakfast',
  );
  const [selectedServingSizeUnit, setSelectedServingSizeUnit] = React.useState('grams');
  const [editableServingSize, setEditableServingSize] = React.useState('1');
  const [isDeleteVisible, setIsDeleteVisible] = useState(false);
  const [itemFoodDetail, setFoodItemDetails] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const user = useSelector(({user}) => user?.userData);
  const [allFoodsDataSearch, setAllFoodsDataSearch] = useState([]);
  const {
    addFromUSDA,
    foodNutrients,
    servingSize,
    servingSizeUnit,
    labelNutrients,
    image,
  } = itemFoodDetail || {};
  const navigation = useNavigation();
  const dispatch = useDispatch();
  
  useEffect(() => {
    apiCall();
  }, []);
  
  async function apiCall() {
    setIsLoading(true);
    if (item.addFromUSDA) {
      dispatch(
        getAllFoodItemByIdRequest({
          payloadData: {
            Id: item.id,
          },
          responseCallback: (status, response) => {
            if (status) {
              console.log({response});
              setFoodItemDetails(response);
              // Initialize serving size from API response
              const servingSize = response?.servingSize || response?.serving_size_g || '1';
              setEditableServingSize(servingSize.toString());
              setSelectedServingSizeUnit(response?.servingSizeUnit || 'grams');
            }
            setIsLoading(false);
          },
        }),
      );
    } else {
      dispatch(
        getMyFoodItemByIdRequest({
          payloadData: {
            Id: item.id,
          },
          responseCallback: (status, response) => {
            if (status) {
              setFoodItemDetails(response);
              // Initialize serving size from API response
              const servingSize = response?.servingSize || response?.serving_size_g || '1';
              setEditableServingSize(servingSize.toString());
              setSelectedServingSizeUnit(response?.servingSizeUnit || 'grams');
            }
            setIsLoading(false);
          },
        }),
      );
    }
  }

  function handleDelete() {
    dispatch(
      deleteMyFoodItemByIdRequest({
        payloadData: {
          Id: item.id,
        },
        responseCallback: (status, response) => {
          if (status) {
          }
          util.topAlert('Food Deleted Successfully');
          navigation.goBack();
          setIsDeleteVisible(false);
        },
      }),
    );
  }

  const getMultiplier = () => {
    // In view mode (isFromNutrition), don't apply multiplier - values from API are already correct
    if (isFromNutrition) {
      return 1;
    }

    // Get the base serving size (original from database)
    const baseServingSize = Number(itemFoodDetail?.servingSize || itemFoodDetail?.serving_size_g || item?.serving_size_g || 100);
    
    // Current serving size (may be edited)
    const currentServingSize = Number(editableServingSize) || 1;
    const currentUnit = selectedServingSizeUnit || servingSizeUnit || 'grams';
    
    // quantity acts as direct multiplier (1,2,...)
    if (currentUnit === 'quantity') return currentServingSize;

    // treat 'grams' or 'g' as same unit
    if (currentUnit === 'grams' || currentUnit === 'g') {
      return currentServingSize / baseServingSize;
    }

    // basic conversions to grams for common units (approx)
    const unitToGram = {
      oz: 28.35,
      lb: 453.592,
      cup: 240,
      cups: 240,
      tbsp: 15,
      tsp: 5,
      ml: 1,
    };
    
    const conv = unitToGram[currentUnit];
    if (conv) {
      const grams = currentServingSize * conv;
      return grams / baseServingSize;
    }

    // fallback: treat as multiplier
    return currentServingSize;
  };

  const scaleNumeric = (value, multiplier) => {
    const num = Number(value);
    if (isNaN(num)) return value;
    const scaled = num * multiplier;
    return Math.round(scaled * 10) / 10;
  };

  const getScaledDataSource = () => {
    const base = itemFoodDetail && Object.keys(itemFoodDetail).length ? itemFoodDetail : item;
    const m = getMultiplier();

    const scaled = {...base};
    const numericKeys = [
      'calories',
      'Kcal',
      'carbohydrates_total_g',
      'fat_total_g',
      'fat_saturated_g',
      'protein_g',
      'sodium_mg',
      'potassium_mg',
      'cholesterol_mg',
      'sugar_g',
      'fiber_g',
      'serving_size_g',
    ];

    numericKeys.forEach(k => {
      if (base && base.hasOwnProperty(k)) {
        scaled[k] = scaleNumeric(base[k], m);
      }
    });

    if (Array.isArray(base.labelNutrients)) {
      scaled.labelNutrients = base.labelNutrients.map(n => ({
        ...n,
        value: scaleNumeric(n.value, m),
      }));
    }

    return scaled;
  };

  const getServingSizeDisplay = () => {
    if (isFromNutrition) {
      // View mode: show saved values from API
      return `${itemFoodDetail?.servingSize || servingSize || '1'} ${itemFoodDetail?.servingSizeUnit || servingSizeUnit || 'grams'}`;
    }
    // Edit mode: return null to trigger editable input
    return null;
  };

  const renderMealRow = (name, value, color, isEditable = false, onChangeText = null) => {
    if (isEditable) {
      return (
        <View>
          <View style={styles.mealView}>
            <Text size={12} type={Fonts.type.base} style={{fontWeight: '500'}}>
              {name}
            </Text>
            <View style={styles.mealsubView}>
              <TextInput
                style={styles.servingsizeInput}
                placeholder="0"
                keyboardType="decimal-pad"
                value={editableServingSize}
                onChangeText={onChangeText}
              />
              <Text
                size={12}
                type={Fonts.type.base}
                style={{fontWeight: '500'}}
                color={color}>
                {selectedServingSizeUnit}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    return (
      <View>
        <View style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: 20,
          }}>
          <Text size={12} type={Fonts.type.base} style={{fontWeight: '500'}}>
            {name}
          </Text>
          <Text
            size={12}
            type={Fonts.type.base}
            style={{fontWeight: '500'}}
            color={color}>
            {value}
          </Text>
        </View>
      </View>
    );
  };

  const renderSeparator = () => {
    return <View style={styles.separator} />;
  };

  const renderGraph = () => {
    const scaled = getScaledDataSource();
    return (
      <>
        <NutritionGraph labelNutrients={scaled.labelNutrients || scaled || []} />
      </>
    );
  };

  const renderNutrients = () => {
    const dataSource = getScaledDataSource();

    const nutrients = Object.entries(dataSource || {})
      .filter(([key, value]) => {
        return (typeof value !== 'object' || value === null) &&
               !['image', 'createdAt', 'updatedAt', 'publishedAt', 'Kcal', 'calories'].includes(key);
      })
      .map(([key, value]) => {
        const formattedKey = key
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (char) => char.toUpperCase());

        let formattedValue = value;
        if (
          key.toLowerCase().includes('carbohydrates') ||
          key.toLowerCase().includes('protein') ||
          key.toLowerCase().includes('fat') ||
          key.toLowerCase().includes('fiber') ||
          key.toLowerCase().includes('sugar')
        ) {
          formattedValue = `${value} g`;
        } else if (
          key.toLowerCase().includes('cholesterol') ||
          key.toLowerCase().includes('sodium') ||
          key.toLowerCase().includes('potassium')
        ) {
          formattedValue = `${value} mg`;
        }

        return {name: formattedKey, value: formattedValue};
      });

    return (
      <View>
        <FlatList
          data={nutrients}
          keyExtractor={(nutrient, index) => `${nutrient.name}-${index}`}
          renderItem={({item}) => {
            return (
              <>
                {renderMealRow(item.name, item.value, Colors.text.blueGray)}
              </>
            );
          }}
        />
      </View>
    );
  };

  const handleSave = () => {
    console.log('=== handleSave Called ===');
    console.log('Item received:', item);
    console.log('User ID:', user?.id);

    // Get scaled data
    const scaled = getScaledDataSource();

    // Get the scaled Kcal value - ensure it's a number first, then convert to string
    const scaledKcal = Number(scaled.calories || scaled.Kcal || 0);

    console.log('Scaled Kcal:', scaledKcal);

    // Map the API response to foodNutrients format using SCALED values
    const foodNutrients = [
      { name: 'Carbohydrates', value: scaled.carbohydrates_total_g || 0, unit: 'g' },
      { name: 'Cholesterol', value: scaled.cholesterol_mg || 0, unit: 'mg' },
      { name: 'Fat (Saturated)', value: scaled.fat_saturated_g || 0, unit: 'g' },
      { name: 'Total Fat', value: scaled.fat_total_g || 0, unit: 'g' },
      { name: 'Fiber', value: scaled.fiber_g || 0, unit: 'g' },
      { name: 'Potassium', value: scaled.potassium_mg || 0, unit: 'mg' },
      { name: 'Protein', value: scaled.protein_g || 0, unit: 'g' },
      { name: 'Sodium', value: scaled.sodium_mg || 0, unit: 'mg' },
      { name: 'Sugar', value: scaled.sugar_g || 0, unit: 'g' },
    ];

    // Calculate labelNutrients - include all three macros for the graph
    const labelNutrients = [
      {
        name: 'Carbohydrates',
        value: scaled.carbohydrates_total_g || 0,
      },
      {
        name: 'Fat',
        value: scaled.fat_total_g || 0,
      },
      {
        name: 'Protein',
        value: scaled.protein_g || 0,
      },
    ];

    // Prepare the payload - convert Kcal to STRING for API
    const payloadData = {
      name: item.name || '',
      description: item.description || '',
      Kcal: scaledKcal.toString(),
      servingSize: Number(editableServingSize) || Number(item.serving_size_g) || 0,
      servingSizeUnit: selectedServingSizeUnit || 'grams',
      packageWeight: item.packageWeight || '',
      foodNutrients: foodNutrients,
      labelNutrients: labelNutrients,
      isQuickAdded: false,
      user: user?.id,
    };

    console.log('=== Payload being sent ===');
    console.log(JSON.stringify(payloadData, null, 2));

    dispatch(
      createMyFoodRequest({
        payloadData,
        responseCallback: (status, response) => {
          console.log('=== API Response ===');
          console.log('Status:', status);
          console.log('Response Data:', JSON.stringify(response, null, 2));

          if (status) {
            const savedFoodId = response?.id || response?.data?.id;
            console.log('Saved Food ID:', savedFoodId);

            if (!savedFoodId) {
              console.error('No ID in response!');
              util.topAlert('Food saved but no ID returned');
              return;
            }

            // Create the saved food item with SCALED values
            const savedFoodItem = {
              ...item,
              id: savedFoodId,
              name: response?.attributes?.name || item.name,
              description: response?.attributes?.description || item.description,
              Kcal: scaledKcal.toString(),
              calories: scaledKcal,
              addFromUSDA: false,
              foodNutrients: foodNutrients,
              labelNutrients: labelNutrients,
              servingSize: Number(editableServingSize),
              servingSizeUnit: selectedServingSizeUnit,
              carbohydrates_total_g: scaled.carbohydrates_total_g || 0,
              fat_total_g: scaled.fat_total_g || 0,
              protein_g: scaled.protein_g || 0,
            };
            console.log('=== Saved Food Item ===');
            console.log(JSON.stringify(savedFoodItem, null, 2));

            if (addFoodInList) {
              console.log('Calling addFoodInList with:', savedFoodItem);
              addFoodInList(savedFoodItem, addForm);
            } else if (getFoodsForDailyNutrition) {
              console.log('Calling getFoodsForDailyNutrition with:', savedFoodItem);
              getFoodsForDailyNutrition(savedFoodItem, addForm, selectedmeal);
            }

            util.topAlert('Food saved successfully!');
          } else {
            console.error('Failed to save food:', response);
            util.topAlert('Failed to save food.');
          }
        },
      }),
    );
  };

  const rerderSaveBtn = () => {
    return (
      <View style={{marginBottom: 30}}>
        <Button
          title="Save"
          onPress={() => {
            handleSave();
            navigation.pop(2);
          }}
          style={[styles.btnStyle, {}]}
        />
      </View>
    );
  };

  const renderBreakfastDropDown = () => {
    return (
      <View style={{backgroundColor: 'white'}}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            marginTop: 20,
          }}>
          <Text size={12} type={Fonts.type.base} style={{fontWeight: '500'}}>
            Meal
          </Text>
          <ButtonView
            onPress={() => setOpenDropDown(!openDropDown)}
            style={styles.breakfastView}>
            <Text
              size={12}
              type={Fonts.type.base}
              style={{fontWeight: '500'}}
              color={Colors.black}>
              {selectedMeal}
            </Text>
            <Image source={Images.dropDrop} />
          </ButtonView>
        </View>
      </View>
    );
  };

  const renderServingSizeUnitDropDown = () => {
    return (
      <View style={{backgroundColor: 'white'}}>
        <View style={styles.servingSizedropdownView}>
          <Text size={12} type={Fonts.type.base} style={{fontWeight: '500'}}>
            Serving Size Unit
          </Text>
          <ButtonView
            onPress={() => setOpenServingSizeUnitDropDown(!openServingSizeUnitDropDown)}
            style={styles.breakfastView}>
            <Text
              size={12}
              type={Fonts.type.base}
              style={{fontWeight: '500'}}
              color={Colors.black}>
              {selectedServingSizeUnit}
            </Text>
            <Image source={Images.dropDrop} />
          </ButtonView>
        </View>
      </View>
    );
  };

  const fetchNutritionForItem = selectedItem => {
    const {name, quantity} = selectedItem;
    const query = `${name}&quantity=${quantity}`;

    console.log(`Fetching nutrition data for query: ${query}`);

    setTimeout(() => {
      const simulatedData = [
        {
          name: name,
          fat_total_g: 10,
          carbohydrates_total_g: 20,
          protein_g: 15,
        },
      ];

      console.log('Fetched data for selected item:', simulatedData);

      const mappedData = simulatedData.map(item => {
        let calories = 0;

        if (item.fat_total_g && typeof item.fat_total_g === 'number') {
          calories += item.fat_total_g * 9;
        }
        if (
          item.carbohydrates_total_g &&
          typeof item.carbohydrates_total_g === 'number'
        ) {
          calories += item.carbohydrates_total_g * 4;
        }
        if (item.protein_g && typeof item.protein_g === 'number') {
          calories += item.protein_g * 4;
        }

        return {
          name: item.name,
          description: `Carbs: ${item.carbohydrates_total_g || 0}g, Fat: ${item.fat_total_g || 0}g, Protein: ${item.protein_g || 0}g`,
          calories: `${calories} Kcal`,
        };
      });

      setAllFoodsDataSearch(mappedData);
      console.log('Nutrition data updated successfully.');
    }, 1000);
  };

  useEffect(() => {
    apiCall();
    if (item) {
      const selectedItem = {name: item.name, quantity: '1 serving'};
      fetchNutritionForItem(selectedItem);
    }
  }, []);

  return (
    <View style={styles.container}>
      <CustomHeaderNutrition
        title={` ${isFromNutrition ? 'Food Details ' : `Add ${selectedMeal}`}`}
        ImageRightSecondSource={!addFromUSDA && Images.Trash}
        ImageRightSource={!addFromUSDA && Images.EditPencil}
        styleRightImageSecond={
          !addFromUSDA && {tintColor: 'red', width: 14, height: 14}
        }
        styleRightImage={!addFromUSDA && {tintColor: 'black'}}
        onPressImageRightSecond={() => {
          !addFromUSDA && setIsDeleteVisible(true);
        }}
        onPressImageRight={() => {
          !addFromUSDA &&
            navigation.navigate('createFood', {
              item: item,
              isEdit: true,
            });
        }}
      />
      {isLoading ? (
        <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <Image
            source={
              image && typeof image === 'object' && image.url
                ? {uri: image.url}
                : item?.image && typeof item.image === 'object' && item.image.url
                ? {uri: item.image.url}
                : Images.dummyImage3
            }
            style={{borderRadius: 20, height: 152, width: '100%', marginTop: 14}}
          />
          <View style={styles.detailView}>
            <Text size={12} type={Fonts.type.base} style={{fontWeight: '500'}}>
              {itemFoodDetail?.name || item?.name || ''}
            </Text>
            {!isFromNutrition && renderBreakfastDropDown()}
            {renderSeparator()}
            {!isFromNutrition && renderServingSizeUnitDropDown()}
            {renderSeparator()}
            {renderMealRow(
              'Serving size',
              getServingSizeDisplay(),
              Colors.text.black,
              !isFromNutrition,
              (text) => setEditableServingSize(text),
            )}
            {renderSeparator()}
            {renderGraph()}
            {renderNutrients()}
            {openDropDown && (
              <View style={styles.dropDrowView}>
                <FlatList
                  data={['Breakfast', 'Lunch', 'Snacks', 'Dinner']}
                  renderItem={({item}) => {
                    return (
                      <ButtonView
                        onPress={() => {
                          setOpenDropDown(false);
                          setSelectedMeal(item);
                        }}
                        style={{padding: 10}}>
                        <Text
                          size={12}
                          color={Colors.black}
                          style={{fontWeight: '400'}}>
                          {item}
                        </Text>
                        <SeperaterView />
                      </ButtonView>
                    );
                  }}
                />
              </View>
            )}
            {openServingSizeUnitDropDown && (
              <View style={[styles.dropDrowView, {marginTop: 60}]}>
                <FlatList
                  data={['grams', 'oz', 'cups', 'quantity']}
                  renderItem={({item}) => {
                    return (
                      <ButtonView
                        onPress={() => {
                          setOpenServingSizeUnitDropDown(false);
                          setSelectedServingSizeUnit(item);
                        }}
                        style={{padding: 10}}>
                        <Text
                          size={12}
                          color={Colors.black}
                          style={{fontWeight: '400'}}>
                          {item}
                        </Text>
                        <SeperaterView />
                      </ButtonView>
                    );
                  }}
                />
              </View>
            )}
          </View>
          {!isFromNutrition && rerderSaveBtn()}
        </ScrollView>
      )}
      <ModalCancel
        title="Are you sure you want to delete?"
        actionTitle={'Delete'}
        isVisible={isDeleteVisible}
        setVisible={setIsDeleteVisible}
        setIsActive={handleDelete}
      />
    </View>
  );
}
